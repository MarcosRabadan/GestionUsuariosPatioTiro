import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Admin, Authenticated } from "../auth/decorators/access.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { SessionUser } from "../auth/types";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserDto } from "./dto/user.dto";
import { UsersService } from "./users.service";

@ApiTags("users")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Sin sesión" })
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get("me")
  @Authenticated()
  @ApiOkResponse({ type: UserDto })
  me(@CurrentUser() user: SessionUser): Promise<UserDto> {
    return this.users.me(user.id);
  }

  @Get("users")
  @Admin()
  @ApiOkResponse({ type: [UserDto] })
  @ApiForbiddenResponse({ description: "Solo Admin" })
  findAll(): Promise<UserDto[]> {
    return this.users.findAll();
  }

  @Get("users/:id")
  @Admin()
  @ApiOkResponse({ type: UserDto })
  @ApiNotFoundResponse()
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<UserDto> {
    return this.users.findOne(id);
  }

  @Patch("users/:id")
  @Admin()
  @ApiOkResponse({ type: UserDto })
  @ApiNotFoundResponse()
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: SessionUser,
  ): Promise<UserDto> {
    return this.users.update(id, dto, user.id);
  }

  @Delete("users/:id")
  @Admin()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: SessionUser): Promise<void> {
    return this.users.remove(id, user.id);
  }
}
