import 'dotenv/config';
import newrelic from 'newrelic';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { createLogger, transports, format } from 'winston';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

import { PrismaClient, User } from './generated/prisma';
import { Errors } from './constants';

const logger = createLogger({
  level: 'info',
  format: format.combine(format.timestamp(), format.json()),
  transports: [new transports.Console()],
});

const app = express();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL!,
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

app.use(express.json());
app.use(cors())

// Create a new user
app.post('/users/new', async (req: Request, res: Response) => {
  try {
    const userData = req.body;
    newrelic.addCustomAttributes({ email: req.body.email, username: req.body.username });

    const isDataValid = !!req.body.email && !!req.body.username && !!req.body.password && !!req.body.firstName && !!req.body.lastName;

    if (!isDataValid) {
      return res
        .status(400)
        .json({
          error: Errors.ValidationError,
          data: undefined,
          success: false,
        });
    }

    const existingUserByEmail = await prisma.user.findFirst({ where: { email: req.body.email }});

    if (existingUserByEmail) {
      return res
        .status(409)
        .json({
          error: Errors.EmailAlreadyInUse,
          data: undefined,
          success: false,
        });
    }

    const existingUserByUsername = await prisma.user.findFirst({ where: { username: req.body.username }});

    if (existingUserByUsername) {
      return res
        .status(409)
        .json({
          error: Errors.UsernameAlreadyTaken,
          data: undefined,
          success: false,
        });
    }


    const user = await prisma.user.create({
      data: {
        ...userData,
        password: generateRandomPassword(10),
      }
    });

    return res.status(201).json({
      error: undefined,
      data: parseUserForResponse(user),
      success: true,
    });
  } catch (error) {
    newrelic.noticeError(error as Error);
    return res.status(500).json({
      error: Errors.ServerError,
      data: undefined,
      success: false,
    });
  }
});

// Edit a user
app.post('/users/edit/:userId', async (req: Request, res: Response) => {
  try {
    const userData = req.body;
    const userId = req.params.userId;
    newrelic.addCustomAttributes({ userId: String(userId), email: req.body.email, username: req.body.username });

    const isDataValid = !!req.body.email && !!req.body.username && !!req.body.firstName && !!req.body.lastName;

    if (!isDataValid) {
      return res
        .status(400)
        .json({
          error: Errors.ValidationError,
          data: undefined,
          success: false,
        });
    }

    const isEmailAlreadyTaken = await prisma.user.findFirst({
      where: {
        email: req.body.email,
        NOT: {
          id: +userId,
        }
      },
    });

    if (isEmailAlreadyTaken) {
      return res
        .status(409)
        .json({
          error: Errors.EmailAlreadyInUse,
          data: undefined,
          success: false,
        });
    }

    const isUsernameAlreadyTaken = await prisma.user.findFirst({
      where: {
        username: req.body.username,
        NOT: {
          id: +userId,
        }
      },
    });

    if (isUsernameAlreadyTaken) {
      return res
        .status(409)
        .json({
          error: Errors.UsernameAlreadyTaken,
          data: undefined,
          success: false,
        });
    }

    const user = await prisma.user.findUnique({
      where: {
        id: +userId,
      },
    });

    if (!user) {
      return res.status(404).json({
        error: Errors.UserNotFound,
        data: undefined,
        success: false,
      })
    }

    const updatedUser = await prisma.user.update({
      where: {
        id: +userId,
      },
      data: {
        ...userData,
      }
    });

    return res.status(200).json({
      error: undefined,
      data: parseUserForResponse(updatedUser),
      success: true,
    });
  } catch (error) {
    newrelic.noticeError(error as Error);
    return res.status(500).json({
      error: Errors.ServerError,
      data: undefined,
      success: false,
    });
  }
});

// Get a user by email
app.get('/users', async (req: Request, res: Response) => {
  try {
    const userEmail = req.query.email as string;
    newrelic.addCustomAttributes({ email: userEmail });

    if (!userEmail) {
      return res
        .status(400)
        .json({
          error: Errors.ValidationError,
          data: undefined,
          success: false,
        });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: userEmail,
      },
    });

    if (!user) {
      return res.status(404).json({
        error: Errors.UserNotFound,
        data: undefined,
        success: false,
      })
    }

    logger.info('Sending user by email', { userEmail });

    return res.status(200).json({
      error: undefined,
      data: parseUserForResponse(user),
      success: true,
    });
  } catch (error) {
    newrelic.noticeError(error as Error);
    return res.status(500).json({
      error: Errors.ServerError,
      data: undefined,
      success: false,
    });
  }
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

function generateRandomPassword(length: number): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
  const passwordArray = [];

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    passwordArray.push(charset[randomIndex]);
  }

  return passwordArray.join('');
}

// We don't want to return the password within the request
function parseUserForResponse (user: User) {
  const returnData = JSON.parse(JSON.stringify(user));

  delete returnData.password;

  return returnData;
}
