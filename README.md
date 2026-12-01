# LambTech Final — backend de mobilité

Prototype Node.js/Express développé lors de la finale du hackathon LambTech :
utilisateurs, itinéraires partagés, suivi de trajet, avis et messagerie Socket.IO.
Le calcul d'itinéraire vélo utilise GraphHopper ; il ne s'agit pas d'un algorithme
d'optimisation ou d'un modèle de machine learning implémenté dans ce dépôt.

## Installation

Prérequis : Node.js 22 ou 24, npm et MongoDB (serveur local ou instance de développement).

```sh
npm ci --ignore-scripts
cp .env.example .env
```

Configurer `MONGO_URI`, un `JWT_SECRET` aléatoire et `GRAPHHOPPER_API_KEY` dans `.env`.
Par exemple, `openssl rand -hex 32` génère un secret JWT local. Ne jamais le committer.
L'inscription existante utilise IntechSMS : ses paramètres sont nécessaires pour
ce parcours, mais aucun fournisseur n'est appelé par les tests.

```sh
npm start       # serveur sur http://localhost:4200, après connexion à MongoDB
npm run dev    # rechargement en développement
npm test       # tests HTTP avec MongoDB et GraphHopper simulés
```

## Calcul d'itinéraire

`POST /api/v1/it/post` requiert `Authorization: Bearer <token>`.
Le token du parcours `POST /api/v1/user/login` est accepté.

```json
{"point": [[-17.45, 14.69], [-17.43, 14.71]]}
```

Chaque point est `[longitude, latitude]`. L'API retourne le JSON GraphHopper en cas
de succès. Erreurs : `400` coordonnées invalides, `401` jeton absent/invalide/expiré,
`503` configuration manquante, `502` échec fournisseur, `504` délai de 10 s dépassé.
Les points indicatifs allemands du prototype ont été retirés. Aucun retry automatique
n'est effectué vers le fournisseur.

## Organisation et validation

- `controllers/`, `services/`, `models/` : HTTP, métier et données MongoDB.
- `routes/`, `middlewares/` : endpoints et authentification.
- `test/` : tests de réponse, validation, JWT, erreurs fournisseur et démarrage sans effets de bord.
- `.github/workflows/ci.yml` : installation depuis le lockfile et tests sur Node 22/24.

## État et limites

La clé GraphHopper précédemment publiée doit être **révoquée et renouvelée auprès
du fournisseur** : la retirer du code ne neutralise pas l'historique et ses copies.
Renouveler également un ancien secret JWT si ses logs ont été exposés.

Ce premier lot sécurise le endpoint de calcul et retire les logs du middleware JWT.
Les autres routes métier, les uploads, les OTP et les événements Socket.IO nécessitent
encore une revue d'autorisations, de limitation de débit et de données personnelles.
Ne pas considérer ce prototype comme prêt pour une exposition en production.
Le serveur Socket.IO attend un hébergement Node persistant ; l'ancien fichier Vercel
n'est pas une configuration de déploiement validée.
