# Structure and roadmap

## Current project structure

```text
.
├── .gitignore                  # Excludes secrets and generated files
├── README.md                   # Setup and local commands
├── frontend/
│   ├── .env.example            # Public API URL template
│   ├── package.json            # Dependencies and commands
│   ├── package-lock.json       # Reproducible npm installation
│   ├── next.config.ts
│   ├── postcss.config.mjs
│   ├── tsconfig.json
│   └── src/
│       ├── app/                # Next.js routes and shared styles
│       │   ├── layout.tsx
│       │   ├── page.tsx        # Foundation page
│       │   ├── globals.css
│       │   └── account/        # Login, registration and profile
│       ├── components/         # Session provider and service status
│       └── lib/                # API client and form validation
├── backend/
│   ├── .env.example            # Server-only configuration template
│   ├── pyproject.toml          # Python dependencies and test settings
│   ├── app/
│   │   ├── main.py             # FastAPI setup and error handling
│   │   ├── api/                # Health and identity routes
│   │   ├── core/               # Settings, MongoDB, security, sessions
│   │   ├── schemas/            # Validated request and response models
│   │   └── services/           # Identity operations
│   └── tests/                  # Backend API and identity tests
└── docs/                       # Architecture, design and progress
```

Local `.env` files, virtual environments, caches and `node_modules` are excluded from version control. They are omitted above.

## Future boundaries

Add `frontend/src/features/<module>/` as modules grow. Keep shared controls in `components/`. Add backend provider adapters under `app/integrations/`, persistence repositories under `app/repositories/` and durable job handlers under `app/workers/` when their first features need them. Keep model weights and generated indexes outside source control.

## Development order

The foundation and identity stages already exist. Preserve them. The [master checklist](master-roadmap.md) records the proposed sequence from homepage design through SkyDiary, media, education, 3D, live data, research and deployment. Review each stage before implementing it. The homepage layout remains open to the owner's visual feedback.
