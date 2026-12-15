FROM eclipse-temurin:21-jre AS api
COPY target/ledger-1.jar /app.jar
USER 10001
ENTRYPOINT ["java","-Xmx192m","-jar","/app.jar"]

FROM nginx:1.28-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/
