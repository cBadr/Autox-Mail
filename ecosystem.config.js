module.exports = {
  apps: [
    { name: "autox-web", script: "node_modules/next/dist/bin/next", args: "start -p 3000", autorestart: true, watch: false },
    { name: "autox-worker", script: "node_modules/tsx/dist/cli.mjs", args: "src/worker/index.ts", autorestart: true, watch: false },
  ],
};
