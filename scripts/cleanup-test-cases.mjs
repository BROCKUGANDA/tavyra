// One-off cleanup of API smoke-test rows.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const res = await db.case.deleteMany({ where: { ownerId: { in: ["acc-mbr-test1", "acc-mbr-other"] } } });
await db.member.deleteMany({ where: { id: { in: ["acc-mbr-test1", "acc-mbr-other"] } } });
console.log(`deleted ${res.count} test cases + members`);
await db.$disconnect();
