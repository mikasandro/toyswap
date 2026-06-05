# Admins Loopi — signalements

## Rôles

Dans Supabase, table `profiles`, colonne `role` :

- `user` (défaut)
- `moderator`
- `admin`

Les profils **`admin`** et **`moderator`** reçoivent une notification in-app + push à chaque signalement d’annonce.

## Promouvoir 2 admins

1. Supabase → **Authentication** → copier l’`UUID` de chaque compte.
2. **SQL Editor** :

```sql
UPDATE profiles
SET role = 'admin'
WHERE id IN (
  'UUID_PREMIER_ADMIN',
  'UUID_SECOND_ADMIN'
);
```

3. Appliquer la migration `037_admin_report_notifications.sql` si ce n’est pas déjà fait.
4. Redéployer l’API Next.js (`/api/listings/report`) sur Vercel.

## Dans l’app

- Menu **Profil** → **Signalements (admin)** (visible uniquement pour admin/modérateur).
- Notification **Nouveau signalement** → ouvre la file d’attente.
