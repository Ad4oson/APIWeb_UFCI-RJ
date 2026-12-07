import { randomBytes, scryptSync } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function gerarHashSenha(senha: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(senha, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function variavelObrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Configure a variável ${nome}.`);
  return valor;
}

async function main() {
  const adminEmail = variavelObrigatoria('SEED_ADMIN_EMAIL');
  const adminSenha = variavelObrigatoria('SEED_ADMIN_PASSWORD');
  const userEmail = variavelObrigatoria('SEED_USER_EMAIL');
  const userSenha = variavelObrigatoria('SEED_USER_PASSWORD');

  if (adminSenha.length < 8 || userSenha.length < 8) {
    throw new Error('As senhas devem ter pelo menos 8 caracteres.');
  }
  if (adminEmail.toLowerCase() === userEmail.toLowerCase()) {
    throw new Error('Use e-mails diferentes para ADMIN e USER.');
  }

  await prisma.usuario.upsert({
    where: { email: adminEmail },
    update: {
      nome: 'Administrador',
      senha: gerarHashSenha(adminSenha),
      role: 'ADMIN',
      ativo: true,
    },
    create: {
      nome: 'Administrador',
      email: adminEmail,
      senha: gerarHashSenha(adminSenha),
      role: 'ADMIN',
      ativo: true,
    },
  });

  await prisma.usuario.upsert({
    where: { email: userEmail },
    update: {
      nome: 'Usuario comum',
      senha: gerarHashSenha(userSenha),
      role: 'USER',
      ativo: true,
    },
    create: {
      nome: 'Usuario comum',
      email: userEmail,
      senha: gerarHashSenha(userSenha),
      role: 'USER',
      ativo: true,
    },
  });

  console.log('Usuários iniciais criados/atualizados.');
}

main()
  .catch((erro: unknown) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
