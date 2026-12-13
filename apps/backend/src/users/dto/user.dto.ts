import { ApiProperty } from "@nestjs/swagger";
import { Role, type User } from "@prisma/client";

export class UserDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: Role, enumName: "Role" })
  role!: Role;

  @ApiProperty()
  createdAt!: Date;

  /** Nunca se devuelve el hash de la contraseña. */
  static from(user: User): UserDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
