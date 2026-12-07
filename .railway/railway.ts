import { defineRailway, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const catanibleVolume = volume("catanible-volume", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "us-west2", sizeMB: 5000 });
  const catanible = service("catanible", {
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    healthcheck: "/api/health",
    deploy: { restartPolicyType: "ON_FAILURE", restartPolicyMaxRetries: 10 },
    replicas: { "us-west2": 1 },
    volumeMounts: { "/data": catanibleVolume },
  });

  return project("catanible", {
    variables: { managed: false },
    resources: [catanible, catanibleVolume],
  });
});
