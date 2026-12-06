import { z } from "zod";
const schema = z
  .object({
    CAMPUSCLOUD_MODE: z.literal("aws"),
    STAGE: z.string().regex(/^[a-z][a-z0-9-]{1,15}$/),
    AWS_REGION: z.string().regex(/^[a-z]{2}(-[a-z]+)+-\d$/),
    TABLE_NAME: z.string().min(3),
    ATTACHMENT_BUCKET: z.string().min(3),
    COGNITO_USER_POOL_ID: z
      .string()
      .regex(/^[a-z]{2}(-[a-z]+)+-\d_[A-Za-z0-9]+$/),
    COGNITO_CLIENT_ID: z.string().min(10),
    WEB_ORIGIN: z
      .url()
      .refine(
        (v) => new URL(v).protocol === "https:" && new URL(v).origin === v,
        "Exact HTTPS origin required",
      ),
    QR_SECRET_ARN: z.string().startsWith("arn:").optional(),
    QR_SECRET_VALUE: z.string().min(32).optional(),
    SNS_TOPIC_ARN: z.string().startsWith("arn:").optional(),
  })
  .refine((value) => value.QR_SECRET_ARN || value.QR_SECRET_VALUE, {
    message: "QR_SECRET_ARN or QR_SECRET_VALUE is required",
  });
export type AwsConfig = z.infer<typeof schema>;
export function awsConfig(env: NodeJS.ProcessEnv = process.env): AwsConfig {
  const result = schema.safeParse(env);
  if (!result.success)
    throw new Error(
      `AWS configuration incomplete: ${[...new Set(result.error.issues.map((i) => i.path[0]))].join(", ")}. No local fallback.`,
    );
  return result.data;
}
