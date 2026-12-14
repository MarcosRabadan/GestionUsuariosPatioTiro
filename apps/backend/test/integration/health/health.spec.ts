import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { createTestApp } from "../support/test-app";

describe("GET /api/v1/health", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it("usa la base SQLite temporal, no el archivo de datos real", () => {
    expect(process.env.DATABASE_URL).toMatch(/patio-tiro-test-.*test-[0-9a-f-]+\.db$/);
  });

  it("dice que el backend llega a la base de datos", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/health").expect(200);
    expect(response.body).toEqual({ status: "ok", database: "up" });
  });
});
