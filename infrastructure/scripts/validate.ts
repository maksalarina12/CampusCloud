import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { parse } from "yaml";
const tags = [
  "Ref",
  "Sub",
  "GetAtt",
  "If",
  "Equals",
  "Not",
  "And",
  "Or",
  "Condition",
  "Join",
];
const customTags = tags.flatMap((tag) =>
  (["scalar", "seq"] as const).map((collection) => ({
    tag: `!${tag}`,
    ...(collection === "seq" ? { collection: "seq" as const } : {}),
    resolve: (value: unknown) => ({
      [tag === "Ref" || tag === "Condition" ? tag : `Fn::${tag}`]: value,
    }),
  })),
);
const read = async (p: string) =>
  parse(await readFile(p, "utf8"), { customTags });
const main = await read("infrastructure/template.yaml"),
  ec2 = await read("infrastructure/ec2/template.yaml");
const r = main.Resources;
assert.equal(main.Transform, "AWS::Serverless-2016-10-31");
for (const id of [
  "Data",
  "Attachments",
  "Pool",
  "HttpApi",
  "ApiFunction",
  "IngestFunction",
  "OutboxFunction",
  "TelemetryRule",
  "IoTInvokePermission",
  "ApiLogs",
  "OperationsDashboard",
])
  assert(r[id], `${id} missing`);
assert.equal(r.Data.DeletionPolicy, "Retain");
assert.equal(r.Data.Properties.GlobalSecondaryIndexes.length, 3);
assert.equal(
  r.Attachments.Properties.PublicAccessBlockConfiguration.BlockPublicPolicy,
  true,
);
assert.equal(r.Client.Properties.GenerateSecret, false);
assert.deepEqual(r.Client.Properties.AllowedOAuthFlows, ["code"]);
assert.equal(r.HttpApi.Properties.Auth.DefaultAuthorizer, "CognitoJwt");
assert(
  r.TelemetryRule.Properties.TopicRulePayload.Sql.includes(
    "clientid() AS sourceClientId",
  ),
);
assert.equal(
  ec2.Resources.Frontend.Properties.MetadataOptions.HttpTokens,
  "required",
);
assert.deepEqual(
  ec2.Resources.WebSecurityGroup.Properties.SecurityGroupIngress.map(
    (v: { FromPort: number }) => v.FromPort,
  ),
  [443],
);
for (const path of [
  "infrastructure/iot/policy.template.json",
  "infrastructure/iot/rule.template.json",
])
  JSON.parse(await readFile(path, "utf8"));
assert(
  !/"Action"\s*:\s*"\*"/.test(
    await readFile("infrastructure/iot/policy.template.json", "utf8"),
  ),
);
console.log(
  "Infrastructure syntax and security invariants PASS. No cloud calls. Run cfn-lint for AWS resource-schema validation; this check is not deployment verification.",
);
