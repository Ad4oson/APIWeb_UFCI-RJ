import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes, scryptSync } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { UsersRepository } from './users.repository';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateOwnUserDto } from './dto/update-own-user.dto';
import { ListUsersDto } from './dto/list-user.dto';

function gerarHashSenha(senha: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(senha, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

@Injectable()
export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  async create(dto: CreateUserDto) {
    const emailExistente = await this.repository.buscarPorEmail(dto.email);
    if (emailExistente) {
      throw new ConflictException('Este e-mail já está cadastrado.');
    }

    const cpfExistente = await this.repository.buscarPorCpf(dto.cpf);
    if (cpfExistente) {
      throw new ConflictException('Este CPF já está cadastrado.');
    }

    return this.repository.criar({
      nome: dto.nome,
      email: dto.email,
      senha: gerarHashSenha(dto.senha),
      telefone: dto.telefone,
      cpf: dto.cpf,
      role: dto.role ?? 'USER',
    });
  }

  findAll(query: ListUsersDto) {
    return this.repository.buscarPaginado(query);
  }

  findActive(query: ListUsersDto) {
    return this.repository.buscarPaginado(query, true);
  }

  async findOne(id: number) {
    const usuario = await this.repository.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    return usuario;
  }

  async findRentals(id: number) {
    await this.findOne(id);
    return this.repository.buscarAlugueisDoUsuario(id);
  }

  async update(id: number, dto: UpdateUserDto) {
    await this.findOne(id);

    if (dto.email !== undefined) {
      const usuarioComEmail = await this.repository.buscarPorEmail(dto.email);
      if (usuarioComEmail && usuarioComEmail.id !== id) {
        throw new ConflictException('Este e-mail já está cadastrado.');
      }
    }

    if (dto.cpf !== undefined) {
      const usuarioComCpf = await this.repository.buscarPorCpf(dto.cpf);
      if (usuarioComCpf && usuarioComCpf.id !== id) {
        throw new ConflictException('Este CPF já está cadastrado.');
      }
    }

    const { senha, ...dados } = dto;
    const dadosAtualizados: Prisma.UsuarioUpdateInput = {
      ...dados,
      ...(senha !== undefined && { senha: gerarHashSenha(senha) }),
    };

    return this.repository.atualizar(id, dadosAtualizados);
  }

  async updateOwn(userId: number, dto: UpdateOwnUserDto) {
    if (dto.email === undefined && dto.senha === undefined) {
      throw new BadRequestException(
        'Informe um novo e-mail ou uma nova senha.',
      );
    }

    await this.findOne(userId);

    if (dto.email !== undefined) {
      const usuarioComEmail = await this.repository.buscarPorEmail(dto.email);
      if (usuarioComEmail && usuarioComEmail.id !== userId) {
        throw new ConflictException('Este e-mail já está cadastrado.');
      }
    }

    return this.repository.atualizar(userId, {
      ...(dto.email !== undefined && { email: dto.email }),
      ...(dto.senha !== undefined && { senha: gerarHashSenha(dto.senha) }),
    });
  }

  async deactivate(id: number) {
    await this.findOne(id);

    const alugueisAtivos = await this.repository.contarAlugueisAtivos(id);
    if (alugueisAtivos > 0) {
      throw new BadRequestException(
        'Não é possível desativar um usuário com aluguéis em andamento.',
      );
    }

    return this.repository.mudarStatus(id, false);
  }

  async activate(id: number) {
    await this.findOne(id);
    return this.repository.mudarStatus(id, true);
  }

  async remove(id: number) {
    await this.findOne(id);

    const historico = await this.repository.contarHistoricoAlugueis(id);
    if (historico > 0) {
      throw new BadRequestException(
        'Não é possível excluir um usuário que possui histórico de aluguéis.',
      );
    }

    return this.repository.deletar(id);
  }
}
