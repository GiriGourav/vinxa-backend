FROM maven:3.9-eclipse-temurin-21 AS tools
FROM eclipse-temurin:27-jdk AS build
COPY --from=tools /usr/share/maven /usr/share/maven
WORKDIR /build
COPY pom.xml .
COPY src src
RUN --mount=type=cache,target=/root/.m2 /usr/share/maven/bin/mvn -B -ntp package

FROM eclipse-temurin:27-jdk
WORKDIR /app
COPY --from=build /build/target/backend.jar app.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
