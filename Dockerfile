FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY index.html .nojekyll ./dist/
COPY assets ./dist/assets
COPY package.json server.mjs ./
EXPOSE 8080
CMD ["node", "server.mjs"]
