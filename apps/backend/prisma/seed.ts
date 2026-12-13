import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

// Crea (o actualiza) el usuario Admin. Idempotente: se puede ejecutar siempre.
async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("ADMIN_EMAIL o ADMIN_PASSWORD sin definir: no se crea el Admin.");
    return;
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hash(password, 10);
    await prisma.user.upsert({
      where: { email },
      update: { role: "Admin" },
      create: { email, name: "Admin", passwordHash, role: "Admin" },
    });
    console.log(`Admin listo: ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
