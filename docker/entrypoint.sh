#!/bin/sh
set -e
npx prisma migrate deploy
exec node --require newrelic build/index.js