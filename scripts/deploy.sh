#!/usr/bin/env bash
# Deploys the committed app to AWS. Needs AWS_PROFILE (or other AWS credentials), Docker,
# and an applied infra/ Terraform stack. Usage: scripts/deploy.sh [--skip-tests]
set -euo pipefail
cd "$(dirname "$0")/.."

APP_PATHS=(server frontend shared db package.json package-lock.json Dockerfile)
if ! git diff --quiet HEAD -- "${APP_PATHS[@]}"; then
  echo "Commit the app changes first, so the image tag matches the code." >&2
  exit 1
fi

tf_output() { terraform -chdir=infra output -raw "$1"; }
REGION=$(tf_output region)
APP_URL=$(tf_output app_url)
WEB_BUCKET=$(tf_output web_bucket)
DISTRIBUTION_ID=$(tf_output distribution_id)
ECR_REPOSITORY_URL=$(tf_output ecr_repository_url)
INSTANCE_ID=$(tf_output instance_id)
LOG_GROUP=$(tf_output log_group_name)
IMAGE="$ECR_REPOSITORY_URL:$(git rev-parse --short HEAD)"

echo "1. Test and build"
if [ "${1:-}" != "--skip-tests" ]; then npm test; fi
npm run build

echo "2. Build and push $IMAGE"
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${ECR_REPOSITORY_URL%%/*}"
if aws ecr describe-images --region "$REGION" --repository-name "${ECR_REPOSITORY_URL#*/}" \
  --image-ids "imageTag=${IMAGE##*:}" >/dev/null 2>&1; then
  echo "Image already in ECR, not rebuilt."
else
  docker build --platform linux/amd64 -t "$IMAGE" .
  docker push "$IMAGE"
fi

echo "3. Upload the frontend"
aws s3 sync frontend/dist/assets "s3://$WEB_BUCKET/assets" \
  --cache-control 'public,max-age=31536000,immutable'
aws s3 sync frontend/dist "s3://$WEB_BUCKET" --delete --exclude 'assets/*' \
  --cache-control 'no-cache'
aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths '/index.html' '/' \
  --query 'Invalidation.Id' --output text

echo "4. Restart the API on $INSTANCE_ID"
REMOTE_COMMANDS=$(jq -n --arg image "$IMAGE" --arg region "$REGION" --arg logs "$LOG_GROUP" '{commands: [
  "set -e",
  "aws ecr get-login-password --region \($region) | docker login --username AWS --password-stdin \($image | split("/")[0])",
  "docker pull \($image)",
  "if docker container inspect api >/dev/null 2>&1; then docker rm -f api; fi",
  "docker run -d --name api --restart unless-stopped -p 80:3000 -v /data:/data -e NO_COLOR=1 --log-driver awslogs --log-opt awslogs-region=\($region) --log-opt awslogs-group=\($logs) \($image)"
]}')
COMMAND_ID=$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE_ID" \
  --document-name AWS-RunShellScript --parameters "$REMOTE_COMMANDS" \
  --query 'Command.CommandId' --output text)
# The waiter exits non-zero when the command fails; the status check below reports why.
aws ssm wait command-executed --region "$REGION" --command-id "$COMMAND_ID" \
  --instance-id "$INSTANCE_ID" || echo "SSM waiter reported a failure." >&2
REMOTE_STATUS=$(aws ssm get-command-invocation --region "$REGION" --command-id "$COMMAND_ID" \
  --instance-id "$INSTANCE_ID" --query 'Status' --output text)
if [ "$REMOTE_STATUS" != "Success" ]; then
  aws ssm get-command-invocation --region "$REGION" --command-id "$COMMAND_ID" \
    --instance-id "$INSTANCE_ID" --query 'StandardErrorContent' --output text >&2
  echo "API restart failed with status $REMOTE_STATUS." >&2
  exit 1
fi

echo "5. Smoke test"
for attempt in $(seq 1 30); do
  if curl -sf "$APP_URL/api/health"; then echo; echo "Deployed: $APP_URL"; exit 0; fi
  sleep 5
done
echo "Health check failed: $APP_URL/api/health" >&2
exit 1
