// Throwaway test data for the payroll HTTP check. Usage: node .tmp-pay-setup.mjs setup|cleanup
import bcrypt from "bcrypt";
process.loadEnvFile(".env");
const { prisma } = await import("./lib/prisma.js");
const mode = process.argv[2];
const users = [
  ["zz-pay-hr@example.test", "HR"],
  ["zz-pay-admin@example.test", "ADMIN"],
];

async function cleanup() {
  await prisma.payrollRun.deleteMany({ where: { month: "2098-12" } });
  await prisma.employee.deleteMany({ where: { fullName: { startsWith: "ZZ Pay " } } });
  await prisma.user.deleteMany({ where: { email: { in: users.map((u) => u[0]) } } });
}

if (mode === "setup") {
  await cleanup();
  const passwordHash = await bcrypt.hash("Test-Pass-12345", 10);
  for (const [email, role] of users) {
    await prisma.user.create({ data: { name: `ZZ Pay ${role}`, email, role, passwordHash, isActive: true } });
  }
  await prisma.employee.create({
    data: { employeeNo: "ZZ-A", fullName: "ZZ Pay A", jobTitle: "Operator", department: "Production", joinDate: new Date("2020-01-01"), basicSalary: 900, paymentMethod: "BANK_TRANSFER" },
  });
  console.log("setup done");
} else {
  await cleanup();
  const left =
    (await prisma.user.count({ where: { email: { in: users.map((u) => u[0]) } } })) +
    (await prisma.employee.count({ where: { fullName: { startsWith: "ZZ Pay " } } })) +
    (await prisma.payrollRun.count({ where: { month: "2098-12" } }));
  console.log("cleanup done, leftovers:", left);
}
await prisma.$disconnect();
