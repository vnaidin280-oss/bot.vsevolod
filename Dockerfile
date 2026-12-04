FROM node:20-slim
WORKDIR /app
COPY package.json index.js ./
EXPOSE 7860
CMD ["node", "index.js"]
