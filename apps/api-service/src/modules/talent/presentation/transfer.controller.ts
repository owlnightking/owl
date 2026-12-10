import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Query, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { TRANSFER_TYPE_KEYS, type TransferType } from "@owl/shared";
import { TRANSFER_SERVICE } from "../domain/transfer.ports";
import { TransferService } from "../application/transfer.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import { TransferPageVo, TransferVo } from "./transfer.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const VALUE_MAX_LENGTH = 200;
const APPROVAL_NO_MAX_LENGTH = 64;
const REMARK_MAX_LENGTH = 500;

class ListTransfersQueryDto {
  @ApiPropertyOptional({ description: "员工姓名或工号关键字", example: "张三" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "异动类型", enum: TRANSFER_TYPE_KEYS, example: "transfer" })
  @IsOptional()
  @IsIn(TRANSFER_TYPE_KEYS)
  type?: TransferType;

  @ApiPropertyOptional({ description: "生效日起（YYYY-MM-DD）", example: "2026-12-01" })
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @ApiPropertyOptional({ description: "生效日止（YYYY-MM-DD）", example: "2026-12-31" })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

class CreateTransferDto {
  @ApiProperty({ description: "员工用户 id", example: 7 })
  @Type(() => Number)
  @IsInt()
  userId!: number;

  @ApiProperty({ description: "异动类型", enum: TRANSFER_TYPE_KEYS, example: "transfer" })
  @IsIn(TRANSFER_TYPE_KEYS)
  type!: TransferType;

  @ApiProperty({ description: "原值（部门/岗位/职级等待变更项的原状态）", example: "财务与商业中心 / 会计" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(VALUE_MAX_LENGTH)
  fromValue!: string;

  @ApiProperty({ description: "新值（生效后的状态）", example: "品牌与运营中心 / 运营专员" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(VALUE_MAX_LENGTH)
  toValue!: string;

  @ApiProperty({ description: "生效日（YYYY-MM-DD）", example: "2026-12-01" })
  @IsDateString()
  effectiveAt!: string;

  @ApiPropertyOptional({ description: "飞书审批单号", example: "AP202612010001" })
  @IsOptional()
  @IsString()
  @MaxLength(APPROVAL_NO_MAX_LENGTH)
  approvalNo?: string | null;

  @ApiPropertyOptional({ description: "备注" })
  @IsOptional()
  @IsString()
  @MaxLength(REMARK_MAX_LENGTH)
  remark?: string | null;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent/transfers")
export class TransferController {
  constructor(@Inject(TRANSFER_SERVICE) private readonly service: TransferService) {}

  @Get()
  @RequirePermission("talent:transfer:read")
  @ApiOperation({ summary: "异动记录分页列表" })
  @ApiOkResponse({ description: "异动记录分页列表", type: TransferPageVo })
  async list(@Query() query: ListTransfersQueryDto) {
    const { items, total } = await this.service.list(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post()
  @RequirePermission("talent:transfer:create")
  @ApiOperation({ summary: "新增异动记录（只增不改：原值→新值 + 生效日 + 审批单号）" })
  @ApiCreatedResponse({ description: "新增成功", type: TransferVo })
  async create(@Body() dto: CreateTransferDto, @CurrentUser() user: AuthPrincipal) {
    return ok(await this.service.create({ ...dto, operatorId: user.userId }));
  }

  @Get("by-user/:userId")
  @RequirePermission("talent:employee:read")
  @ApiOperation({ summary: "某员工的异动时间线（档案抽屉用）" })
  @ApiParam({ name: "userId", description: "员工用户 id", example: 7 })
  @ApiOkResponse({ description: "异动记录列表", type: [TransferVo] })
  async listByUser(@Param("userId", ParseIntPipe) userId: number) {
    return ok(await this.service.listByUser(userId));
  }
}
