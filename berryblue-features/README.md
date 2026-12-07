# BerryBlue features: SEO guide, Web Push, Multiplayer rooms

## 1. Pehle SQL chalao (Supabase SQL Editor, is tarteeb se)

1. `supabase/migrations/20261207100000_game_guide.sql`
2. `supabase/migrations/20261207110000_push_subscriptions.sql`
3. `supabase/migrations/20261207120000_rooms.sql`

SQL pehle zaroori hai: site ab `how_to_play` aur `faq` columns parhti hai.

## 2. Patch lagao (repo root se)

```powershell
# zip ko repo root mein extract karo, phir:
node berryblue-features/apply.mjs
```

Har edit ki hui file ki `.orig` copy ban jati hai. Do dafa chalane se koi nuqsan nahi.
Agar koi "PROBLEM" line aaye to us file ka edit haath se karna hoga (line mein file aur jagah likhi hoti hai).

## 3. Package

```powershell
pnpm --filter @berryblue/admin add web-push
pnpm --filter @berryblue/admin add -D @types/web-push
pnpm --filter @berryblue/admin exec web-push generate-vapid-keys
```

## 4. Env

`apps/admin/.env.local`

```
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:support@berryblue.online
# optional: naye game par auto notification band karne ke liye
# AUTO_NOTIFY_NEW_GAMES=false
```

`apps/web/.env.local` (aur hosting ke production env mein, phir rebuild)

```
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<wahi public key>
```

Private key kabhi web app ya NEXT_PUBLIC_ mein nahi jati.

## 5. Check

```powershell
pnpm --filter web typecheck
pnpm --filter @berryblue/admin typecheck
pnpm --filter web build
```

Push sirf production build mein chalta hai (service worker dev mein off hai): `pnpm --filter web build` phir `pnpm --filter web start`.
