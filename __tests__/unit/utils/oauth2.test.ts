import { afterEach, describe, expect, test } from "vitest";
import { Server } from "http";
import { AddressInfo } from "net";
import express from "express";
import bodyParser from "body-parser";
import { OAuth2Authenticator } from "../../../src/utils/authentication";
import { getAllScopes } from "../../../src/utils/oauth2Scopes";
import { OAuth2Configuration } from "../../../src/model";

describe("OAuth2 authentication", () => {
  let server: Server | undefined;

  afterEach(() => server?.close());

  describe("successful authentication", () => {
    test("single request", async () => {
      const app = express();
      app.use(
        bodyParser.text({
          type: "*/*",
        }),
      );
      app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
        res.status(200).json({
          access_token: req.body,
          expires_in: 300,
        });
      });
      server = app.listen();
      const address = server.address() as AddressInfo;

      const configuration: OAuth2Configuration = {
        oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
        oauth2ClientId: "clientId",
        oauth2ClientSecret: "clientSecret",
        host: "dummy",
        integrator: "Worldline",
      };
      const authenticator = new OAuth2Authenticator(configuration);
      const expectedScopes = getAllScopes().join(" ");
      const authorization = await authenticator.getAuthorization("", "", "", [], "/operations");
      expect(authorization).toBe(`Bearer grant_type=client_credentials&client_id=clientId&client_secret=clientSecret&scope=${expectedScopes}`);
    });

    test("multiple requests", async () => {
      let requestCount = 0;

      let returnResponse: () => void = () => setTimeout(() => returnResponse(), 100);

      const app = express();
      app.use(
        bodyParser.text({
          type: "*/*",
        }),
      );
      app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
        requestCount++;
        returnResponse = (): void => {
          res.status(200).json({
            access_token: req.body,
            expires_in: 300,
          });
        };
      });
      server = app.listen();
      const address = server.address() as AddressInfo;

      const configuration: OAuth2Configuration = {
        oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
        oauth2ClientId: "clientId",
        oauth2ClientSecret: "clientSecret",
        host: "dummy",
        integrator: "Worldline",
      };
      const authenticator = new OAuth2Authenticator(configuration);
      const expectedScopes = getAllScopes().join(" ");
      const authorizations = Array.from({ length: 10 }, () => authenticator.getAuthorization("", "", "", [], "/operations"));
      returnResponse();

      for (const authorization of await Promise.all(authorizations)) {
        expect(authorization).toBe(`Bearer grant_type=client_credentials&client_id=clientId&client_secret=clientSecret&scope=${expectedScopes}`);
      }
      expect(requestCount).toBe(1);
    });
  });

  describe("failed authentication", () => {
    test("single request", async () => {
      const app = express();
      app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
        res.status(401).json({
          error: "unauthorized_client",
          error_description: "INVALID_CREDENTIALS: Invalid client credentials",
        });
      });
      server = app.listen();
      const address = server.address() as AddressInfo;

      const configuration: OAuth2Configuration = {
        oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
        oauth2ClientId: "clientId",
        oauth2ClientSecret: "clientSecret",
        host: "dummy",
        integrator: "Worldline",
      };
      const authenticator = new OAuth2Authenticator(configuration);
      const error = await authenticator.getAuthorization("", "", "", [], "/operations").catch((error) => error);
      expect(error?.message).toBe("There was an error while retrieving the OAuth2 access token: unauthorized_client - INVALID_CREDENTIALS: Invalid client credentials");
    });

    test("multiple requests", async () => {
      let requestCount = 0;

      let returnResponse: () => void = () => setTimeout(() => returnResponse(), 100);

      const app = express();
      app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
        requestCount++;
        returnResponse = (): void => {
          res.status(401).json({
            error: "unauthorized_client",
            error_description: "INVALID_CREDENTIALS: Invalid client credentials",
          });
        };
      });
      server = app.listen();
      const address = server.address() as AddressInfo;

      const configuration: OAuth2Configuration = {
        oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
        oauth2ClientId: "clientId",
        oauth2ClientSecret: "clientSecret",
        host: "dummy",
        integrator: "Worldline",
      };
      const authenticator = new OAuth2Authenticator(configuration);
      const results = Array.from({ length: 10 }, () => authenticator.getAuthorization("", "", "", [], "/operations"));
      returnResponse();

      for (const result of await Promise.allSettled(results)) {
        expect(result.status).toBe("rejected");
        expect((result as PromiseRejectedResult).reason.message).toBe(
          "There was an error while retrieving the OAuth2 access token: unauthorized_client - INVALID_CREDENTIALS: Invalid client credentials",
        );
      }
      expect(requestCount).toBe(1);
    });
  });

  describe("expired token", () => {
    test("single request", async () => {
      let requestCount = 0;

      const app = express();
      app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
        requestCount++;
        res.status(200).json({
          access_token: "expiredAccessToken",
          expires_in: -1,
        });
      });
      server = app.listen();
      const address = server.address() as AddressInfo;

      const configuration: OAuth2Configuration = {
        oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
        oauth2ClientId: "clientId",
        oauth2ClientSecret: "clientSecret",
        host: "dummy",
        integrator: "Worldline",
      };
      const authenticator = new OAuth2Authenticator(configuration);
      const authorization = await authenticator.getAuthorization("", "", "", [], "/operations");
      expect(authorization).toBe("Bearer expiredAccessToken");
      expect(requestCount).toBe(1);

      const authorization2 = await authenticator.getAuthorization("", "", "", [], "/operations");
      expect(authorization2).toBe("Bearer expiredAccessToken");
      expect(requestCount).toBe(2);
    });

    test("multiple requests", async () => {
      let requestCount = 0;

      let returnResponse: () => void = () => setTimeout(() => returnResponse(), 100);

      const app = express();
      app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
        requestCount++;
        returnResponse = (): void => {
          res.status(200).json({
            access_token: "accessToken",
            expires_in: -1,
          });
        };
      });
      server = app.listen();
      const address = server.address() as AddressInfo;

      const configuration: OAuth2Configuration = {
        oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
        oauth2ClientId: "clientId",
        oauth2ClientSecret: "clientSecret",
        host: "dummy",
        integrator: "Worldline",
      };
      const authenticator = new OAuth2Authenticator(configuration);
      const authorizations = Array.from({ length: 10 }, () => authenticator.getAuthorization("", "", "", [], "/operations"));
      returnResponse();

      for (const authorization of await Promise.all(authorizations)) {
        expect(authorization).toBe("Bearer accessToken");
      }
      expect(requestCount).toBe(1);
    });
  });

  // currently all paths match
  test.skip("unsupported path", async () => {
    const app = express();
    server = app.listen();
    const address = server.address() as AddressInfo;

    const configuration: OAuth2Configuration = {
      oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
      oauth2ClientId: "clientId",
      oauth2ClientSecret: "clientSecret",
      host: "dummy",
      integrator: "Worldline",
    };
    const authenticator = new OAuth2Authenticator(configuration);
    const error = await authenticator.getAuthorization("", "", "", [], "/unsupported-path").catch((error) => error);
    expect(error?.message).toBe("Scope could not be found for path /unsupported-path");
  });

  test("custom scopes", async () => {
    const app = express();
    app.use(
      bodyParser.text({
        type: "*/*",
      }),
    );
    app.post("/auth/realms/api/protocol/openid-connect/token", (req, res) => {
      res.status(200).json({
        access_token: req.body,
        expires_in: 300,
      });
    });
    server = app.listen();
    const address = server.address() as AddressInfo;

    const configuration: OAuth2Configuration = {
      oauth2TokenUri: `http://localhost:${address.port}/auth/realms/api/protocol/openid-connect/token`,
      oauth2ClientId: "clientId",
      oauth2ClientSecret: "clientSecret",
      oauth2Scopes: "scope1 scope2",
      host: "dummy",
      integrator: "Worldline",
    };
    const authenticator = new OAuth2Authenticator(configuration);
    const expectedScopes = "scope1 scope2";
    const authorization = await authenticator.getAuthorization("", "", "", [], "/operations");
    expect(authorization).toBe(`Bearer grant_type=client_credentials&client_id=clientId&client_secret=clientSecret&scope=${expectedScopes}`);
  });
});
