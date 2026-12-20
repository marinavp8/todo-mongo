# todo-mongo

Lista de tareas (Node.js + MongoDB) pensada para demostrar GitOps con Argo CD en Kubernetes.

- `deploy/` – manifiestos (Kustomize): MongoDB (StatefulSet con disco), aplicación (2 réplicas repartidas por zonas, PDB) e Ingress de Traefik. El código de la app va en un ConfigMap, así que solo se usan imágenes públicas (`node:20-alpine`, `mongo:7`).
- `argocd/application.yaml` – `Application` de Argo CD que sincroniza `deploy/` con sincronización automática (`prune` + `selfHeal`).

## Uso

```bash
kubectl apply -f argocd/application.yaml      # con Argo CD ya instalado
kubectl -n todo get pods
```

API: `GET/POST /api/todos`, `PUT/DELETE /api/todos/<id>`. Salud: `/healthz`, `/readyz`.

## Aviso

MongoDB va **sin autenticación** y sin TLS; solo es alcanzable dentro del cluster. Es una demo para clase, no una configuración de producción.
