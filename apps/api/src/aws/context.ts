import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { awsConfig } from "./config.js";
import { DynamoStore } from "./dynamo.js";
import { S3Blobs } from "./s3.js";
import { SignedTokens } from "../auth/tokens.js";
import { ensure } from "../domain/errors.js";
export async function awsContext() {
  const config = awsConfig();
  const secret = await new SecretsManagerClient({ maxAttempts: 3 }).send(
    new GetSecretValueCommand({ SecretId: config.QR_SECRET_ARN }),
  );
  ensure(
    secret.SecretString && secret.SecretString.length >= 32,
    500,
    "SIGNING_CONFIG",
    "Signing secret unavailable.",
  );
  const store = new DynamoStore(config.TABLE_NAME),
    tokens = new SignedTokens(secret.SecretString),
    blobs = new S3Blobs(config.ATTACHMENT_BUCKET),
    sns = new SNSClient({ maxAttempts: 3 });
  const send = async (summary: string) => {
    ensure(
      config.SNS_TOPIC_ARN,
      503,
      "SNS_NOT_CONFIGURED",
      "SNS belum dikonfigurasi.",
    );
    await sns.send(
      new PublishCommand({
        TopicArn: config.SNS_TOPIC_ARN,
        Subject: "CampusCloud demo: pembaruan layanan",
        Message: summary,
      }),
    );
  };
  return { config, store, tokens, blobs, secret: secret.SecretString, send };
}
