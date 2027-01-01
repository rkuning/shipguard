from __future__ import annotations

from workers import WorkerEntrypoint, wsgi  # type: ignore[import-not-found]

from shipguard.app import create_app

app = create_app()


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        # Forward self.env so Flask routes read D1 and Upstash bindings per request.
        return await wsgi.fetch(app, request, self.env)
