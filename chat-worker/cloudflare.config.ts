import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
	worker: {
		name: "zzyn-chat",
		compatibilityDate: "2026-12-01",
		entrypoint: "src/index.ts",
		// re-embed new or changed materials every hour (the Douban sync lands around 04:17 Beijing)
		triggers: [triggers.scheduled({ schedule: "40 * * * *" })],
		env: {
			SITE_URL: bindings.text("https://zzyn.github.io"),
			ALLOWED_ORIGINS: bindings.text("https://zzyn.github.io,http://localhost:4321,http://127.0.0.1:4321"),
			// chat model: Workers AI (free daily quota, no key). Set CHAT_PROVIDER to "deepseek"
			// and add the DEEPSEEK_API_KEY secret to use DeepSeek's API instead.
			CHAT_PROVIDER: bindings.text("workers-ai"),
			CHAT_MODEL: bindings.text("@cf/qwen/qwen3.8-27b"),
			AI: bindings.ai({ dev: { remote: true } }),
			DEEPSEEK_MODEL: bindings.text("deepseek-chat"),
			DEEPSEEK_BASE_URL: bindings.text("https://api.deepseek.com"),
			// public questions for the asks page (created on first deploy)
			DB: bindings.d1({ name: "zzyn-asks" }),
			// materials the asks page can cite, embedded with @cf/baai/bge-m3 (1024 dims, cosine);
			// created with: cf vectorize create --name zzyn-materials --index-config-dimensions 1024 --index-config-metric cosine
			VECTORS: bindings.vectorize({ name: "zzyn-materials" }),
			// private travel data and photos (password-gated); namespace created with
			// cf kv namespaces create --title zzyn-travel
			TRAVEL: bindings.kv({ id: "4b5d32fb657e43b4ae4472615f128755" }),
			// the travel password: cf workers secrets update TRAVEL_PASSWORD --worker zzyn-chat
			TRAVEL_PASSWORD: bindings.secret(),
			// review token for /admin/asks: cf workers secrets update ADMIN_TOKEN --worker zzyn-chat
			ADMIN_TOKEN: bindings.secret(),
			RATE_LIMITER: bindings.rateLimit({
				namespace: "1001",
				simple: {
					limit: 20,
					period: 60,
				},
			}),
		},
	},
});
