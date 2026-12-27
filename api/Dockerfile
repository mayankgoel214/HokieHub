# Build with the full JDK, run on a slim JRE. Dependencies are a separate layer so a code change
# does not re-download them.
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src src
RUN mvn -q -B package -DskipTests

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
# The same Redis the tests run. Used only with LOCAL_REDIS=true (start.sh).
COPY --from=redis:7-alpine /usr/local/bin/redis-server /usr/local/bin/
RUN addgroup -S app && adduser -S app -G app
USER app
COPY --from=build /app/target/api-*.jar app.jar
COPY start.sh .
EXPOSE 8080
ENTRYPOINT ["./start.sh"]
