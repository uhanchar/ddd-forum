FROM newrelic/infrastructure:latest

ARG NRI_PG_VER=2.28.0

RUN wget -qO /tmp/nri-postgresql.tar.gz \
    "https://github.com/newrelic/nri-postgresql/releases/download/v${NRI_PG_VER}/nri-postgresql_linux_${NRI_PG_VER}_amd64.tar.gz" && \
    tar -xzf /tmp/nri-postgresql.tar.gz -C /tmp/ && \
    mkdir -p /var/db/newrelic-infra/newrelic-integrations/bin && \
    find /tmp -name "nri-postgresql" -type f -exec mv {} /var/db/newrelic-infra/newrelic-integrations/bin/nri-postgresql \; && \
    chmod +x /var/db/newrelic-infra/newrelic-integrations/bin/nri-postgresql && \
    rm /tmp/nri-postgresql.tar.gz