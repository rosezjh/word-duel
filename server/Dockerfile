FROM node:20-alpine
WORKDIR /app
COPY package.json server.js words.json ECDICT-LICENSE.txt ./
COPY node_modules ./node_modules
COPY public ./public
EXPOSE 3002
CMD ["node", "server.js"]
