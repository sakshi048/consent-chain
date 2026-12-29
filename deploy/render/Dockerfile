FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /src
COPY bank-service/pom.xml bank-service/
COPY aggregator-service/pom.xml aggregator-service/
COPY bank-service/src/main bank-service/src/main
COPY aggregator-service/src/main aggregator-service/src/main
RUN mvn -B -ntp -f bank-service/pom.xml -Dmaven.test.skip=true package && \
    mvn -B -ntp -f aggregator-service/pom.xml -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre-alpine
RUN apk add --no-cache nginx bash
WORKDIR /app
COPY --from=build /src/bank-service/target/bank-service-*.jar bank.jar
COPY --from=build /src/aggregator-service/target/aggregator-service-*.jar aggregator.jar
COPY docs/databaseScripts/bank_data_seed.sql bank_data_seed.sql
COPY deploy/nginx.conf gateway.conf
COPY deploy/render/start.sh start.sh
# Filess assigns schema names. Only use the bank connection's current database.
RUN sed -i '/^USE bank_service_db;/d' bank_data_seed.sql && \
    ! grep -iE '^[[:space:]]*USE[[:space:]]' bank_data_seed.sql
USER 10001:10001
EXPOSE 10000
ENTRYPOINT ["bash", "/app/start.sh"]
