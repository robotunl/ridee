import { closeDatabase } from "./client";
import {
  DEMO_USER_DISPLAY_NAME,
  DEMO_USER_EMAIL,
  DEMO_USER_PASSWORD,
  seedAll,
} from "./seed";

try {
  const result = await seedAll();
  console.log(`Seeded ${result.routeCount} routes.`);
  console.log(
    `Demo user: ${DEMO_USER_EMAIL} / ${DEMO_USER_PASSWORD} (${DEMO_USER_DISPLAY_NAME})`,
  );
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
