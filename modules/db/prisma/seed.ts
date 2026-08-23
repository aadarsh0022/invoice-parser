import { PrismaClient, MembershipRole, PlanTier } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: "demo-co" },
    update: {},
    create: {
      name: "Demo Co",
      slug: "demo-co",
      plan: PlanTier.STARTER,
    },
  });

  const user = await prisma.user.upsert({
    where: { email: "owner@demo.co" },
    update: {},
    create: {
      email: "owner@demo.co",
      name: "Demo Owner",
      passwordHash: hashPassword("password123"),
    },
  });

  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: {},
    create: {
      organizationId: org.id,
      userId: user.id,
      role: MembershipRole.OWNER,
    },
  });

  console.log("Seeded demo org:", org.slug, "login: owner@demo.co / password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
