import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Put, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { IsArray, IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from "class-validator";
import {
  ACCOUNT_CATEGORY_KEYS,
  ACCOUNT_DIRECTION_KEYS,
  AUX_TYPE_KEYS,
  type AccountCategory,
  type AccountDirection,
  type AuxType,
} from "@owl/shared";
import { ACCOUNT_SERVICE } from "../domain/accounting.ports";
import { AccountService } from "../application/account.service";
import { ok } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission } from "../../auth/index";
import { AccountTreeNodeVo, AccountVo } from "./finance.vo";

const CODE_PATTERN = /^\d{4,8}$/;
const NAME_MAX_LENGTH = 50;

class CreateAccountDto {
  @ApiProperty({ description: "科目编码（四到八位数字）", example: "100201" })
  @IsString()
  @Matches(CODE_PATTERN, { message: "科目编码必须是四到八位数字" })
  code!: string;

  @ApiProperty({ description: "科目名称", example: "工行存款" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({ description: "上级科目 id", example: 2 })
  @IsOptional()
  parentId?: number | null;

  @ApiProperty({ description: "余额方向", enum: ACCOUNT_DIRECTION_KEYS, example: "debit" })
  @IsIn(ACCOUNT_DIRECTION_KEYS)
  direction!: AccountDirection;

  @ApiProperty({ description: "类别", enum: ACCOUNT_CATEGORY_KEYS, example: "asset" })
  @IsIn(ACCOUNT_CATEGORY_KEYS)
  category!: AccountCategory;

  @ApiPropertyOptional({ description: "辅助核算类型", example: ["department"], type: [String] })
  @IsOptional()
  @IsArray()
  @IsIn(AUX_TYPE_KEYS, { each: true })
  auxTypes?: AuxType[];

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  remark?: string | null;
}

class UpdateAccountDto {
  @ApiPropertyOptional({ description: "科目名称" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({ description: "是否启用" })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ description: "辅助核算类型", type: [String] })
  @IsOptional()
  @IsArray()
  @IsIn(AUX_TYPE_KEYS, { each: true })
  auxTypes?: AuxType[];

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  remark?: string | null;
}

@ApiTags("财务中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("finance/accounts")
export class FinanceAccountController {
  constructor(@Inject(ACCOUNT_SERVICE) private readonly service: AccountService) {}

  @Get()
  @RequirePermission("finance:account:read")
  @ApiOperation({ summary: "科目树（含下级）" })
  @ApiOkResponse({ description: "科目树", type: [AccountTreeNodeVo] })
  async tree() {
    return ok(await this.service.list());
  }

  @Get("flat")
  @RequirePermission("finance:account:read")
  @ApiOperation({ summary: "科目平铺列表（制单选科目用）" })
  @ApiOkResponse({ description: "科目列表", type: [AccountVo] })
  async flat() {
    return ok(await this.service.flatList());
  }

  @Post()
  @RequirePermission("finance:account:write")
  @ApiOperation({ summary: "新增科目（编码唯一；有下级自动转非明细）" })
  @ApiCreatedResponse({ description: "新增成功", type: AccountVo })
  async create(@Body() dto: CreateAccountDto) {
    return ok(await this.service.create({ ...dto, parentId: dto.parentId ?? null, auxTypes: dto.auxTypes ?? [] }));
  }

  @Put(":id")
  @RequirePermission("finance:account:write")
  @ApiOperation({ summary: "编辑科目（名称/停用/辅助核算）" })
  @ApiParam({ name: "id", description: "科目 id", example: 2 })
  @ApiOkResponse({ description: "更新结果" })
  async update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateAccountDto) {
    await this.service.update(id, dto);
    return ok({ updated: true });
  }
}
