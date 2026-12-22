import prisma from '../server/utils/prisma'

async function main() {
  const user = await prisma.user.upsert({
    where: { phone: '+10000000000' },
    update: {},
    create: {
      name: 'John Doe',
      email: 'john.doe@example.com',
      phone: '+10000000000',
      dob: new Date('1990-01-01T00:00:00.000Z'),
      gender: 'Other',
    },
  })

  console.log('Seeded user:', user)
}

try {
  await main()
} catch (error_) {
  console.error(error_)
  throw error_
} finally {
  await prisma.$disconnect()
}
