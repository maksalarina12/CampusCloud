import serverless from "serverless-http";
import { createApp } from "../app.js";
import { awsContext } from "./context.js";
import { cognitoIdentity } from "./cognito.js";
import { lambdaHttp } from "./http.js";
let cached: ReturnType<typeof serverless> | undefined;
export const handler: ReturnType<typeof serverless> = async (
  event,
  context,
) => {
  if (!cached) {
    const c = await awsContext();
    const { app } = createApp({
      store: c.store,
      mode: "aws",
      stage: c.config.STAGE,
      configuredServices: [
        "Cognito",
        "API Gateway",
        "Lambda",
        "DynamoDB",
        "S3",
        "CloudWatch",
        ...(c.config.SNS_TOPIC_ARN ? ["SNS"] : []),
        ...(process.env.IOT_ENABLED === "true" ? ["IoT Core"] : []),
      ],
      tokens: c.tokens,
      blobs: c.blobs,
      cursorSecret: c.secret,
      origin: c.config.WEB_ORIGIN,
      resolveIdentity: cognitoIdentity(
        c.store,
        c.config.AWS_REGION,
        c.config.COGNITO_USER_POOL_ID,
        c.config.COGNITO_CLIENT_ID,
      ),
      send: c.send,
    });
    cached = lambdaHttp(app, c.config.STAGE);
  }
  return cached(event, context);
};
