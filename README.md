# Student Task Manager

A React and Vite scaffold for the Student Task Manager project. This phase
contains a placeholder page only; authentication, task management, and backend
configuration will be added in later phases.

## Requirements

- Node.js LTS
- npm

## Local development

Install dependencies:

```sh
npm install
```

Start the development server:

```sh
npm run dev
```

Create a production build:

```sh
npm run build
```

Preview the production build locally:

```sh
npm run preview
```

## Deployment

The app is deployed as a Cloudflare Workers static-assets project at
[task-desk.s-kedrick07.workers.dev](https://task-desk.s-kedrick07.workers.dev).
It deploys from the `main` branch on every push.

Cloudflare build settings:

- Build command: `npm run build`
- Output directory: `dist`

`PROJECT_PLAN.md` describes Cloudflare Pages, but Cloudflare's setup flow
created a Workers static-assets project instead. It provides the same free
static hosting.
