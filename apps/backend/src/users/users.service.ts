import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserDto } from "./dto/user.dto";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async me(id: string): Promise<UserDto> {
    return this.findOne(id);
  }

  async findAll(): Promise<UserDto[]> {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: "asc" } });
    return users.map((u) => UserDto.from(u));
  }

  async findOne(id: string): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("Usuario no encontrado");
    return UserDto.from(user);
  }

  async update(id: string, dto: UpdateUserDto, actingUserId: string): Promise<UserDto> {
    await this.findOne(id);
    if (id === actingUserId && dto.role && dto.role !== "Admin") {
      throw new BadRequestException("No puedes quitarte el rol de Admin a ti mismo");
    }
    const user = await this.prisma.user.update({
      where: { id },
      data: { name: dto.name?.trim(), role: dto.role },
    });
    return UserDto.from(user);
  }

  async remove(id: string, actingUserId: string): Promise<void> {
    if (id === actingUserId) throw new BadRequestException("No puedes borrar tu propia cuenta");
    await this.findOne(id);
    await this.prisma.user.delete({ where: { id } });
  }
}
