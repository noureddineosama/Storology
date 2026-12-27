using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Storology.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261227102709_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "AspNetRoles",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                NormalizedName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                ConcurrencyStamp = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetRoles", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUsers",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                FullName = table.Column<string>(type: "text", nullable: false),
                UserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                NormalizedUserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                NormalizedEmail = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                EmailConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                PasswordHash = table.Column<string>(type: "text", nullable: true),
                SecurityStamp = table.Column<string>(type: "text", nullable: true),
                ConcurrencyStamp = table.Column<string>(type: "text", nullable: true),
                PhoneNumber = table.Column<string>(type: "text", nullable: true),
                PhoneNumberConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                TwoFactorEnabled = table.Column<bool>(type: "boolean", nullable: false),
                LockoutEnd = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                LockoutEnabled = table.Column<bool>(type: "boolean", nullable: false),
                AccessFailedCount = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUsers", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "idempotency_records",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                Scope = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                Key = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                RequestHash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                StatusCode = table.Column<int>(type: "integer", nullable: false),
                ResponseBodyJson = table.Column<string>(type: "text", nullable: false),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                ExpiresAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_idempotency_records", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "merchants",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Email = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                FullName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                EmailVerified = table.Column<bool>(type: "boolean", nullable: false),
                VerificationCodeHash = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                VerificationCodeExpiresAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                VerificationFailedAttempts = table.Column<int>(type: "integer", nullable: false),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_merchants", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "payment_callbacks",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                PaymentAttemptId = table.Column<Guid>(type: "uuid", nullable: true),
                Provider = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                ExternalTransactionId = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                IsPending = table.Column<bool>(type: "boolean", nullable: false),
                IsSuccess = table.Column<bool>(type: "boolean", nullable: false),
                PayloadSha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                HmacValid = table.Column<bool>(type: "boolean", nullable: false),
                Processed = table.Column<bool>(type: "boolean", nullable: false),
                RawPayloadJson = table.Column<string>(type: "text", nullable: false),
                ReceivedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_payment_callbacks", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "AspNetRoleClaims",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                RoleId = table.Column<Guid>(type: "uuid", nullable: false),
                ClaimType = table.Column<string>(type: "text", nullable: true),
                ClaimValue = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetRoleClaims", x => x.Id);
                table.ForeignKey(
                    name: "FK_AspNetRoleClaims_AspNetRoles_RoleId",
                    column: x => x.RoleId,
                    principalTable: "AspNetRoles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserClaims",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                ClaimType = table.Column<string>(type: "text", nullable: true),
                ClaimValue = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserClaims", x => x.Id);
                table.ForeignKey(
                    name: "FK_AspNetUserClaims_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserLogins",
            columns: table => new
            {
                LoginProvider = table.Column<string>(type: "text", nullable: false),
                ProviderKey = table.Column<string>(type: "text", nullable: false),
                ProviderDisplayName = table.Column<string>(type: "text", nullable: true),
                UserId = table.Column<Guid>(type: "uuid", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserLogins", x => new { x.LoginProvider, x.ProviderKey });
                table.ForeignKey(
                    name: "FK_AspNetUserLogins_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserRoles",
            columns: table => new
            {
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                RoleId = table.Column<Guid>(type: "uuid", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserRoles", x => new { x.UserId, x.RoleId });
                table.ForeignKey(
                    name: "FK_AspNetUserRoles_AspNetRoles_RoleId",
                    column: x => x.RoleId,
                    principalTable: "AspNetRoles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_AspNetUserRoles_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserTokens",
            columns: table => new
            {
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                LoginProvider = table.Column<string>(type: "text", nullable: false),
                Name = table.Column<string>(type: "text", nullable: false),
                Value = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserTokens", x => new { x.UserId, x.LoginProvider, x.Name });
                table.ForeignKey(
                    name: "FK_AspNetUserTokens_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "stores",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                MerchantId = table.Column<Guid>(type: "uuid", nullable: false),
                Name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Slug = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                Category = table.Column<string>(type: "text", nullable: false),
                Tagline = table.Column<string>(type: "text", nullable: true),
                Description = table.Column<string>(type: "text", nullable: true),
                LogoUrl = table.Column<string>(type: "text", nullable: true),
                CoverUrl = table.Column<string>(type: "text", nullable: true),
                OwnerName = table.Column<string>(type: "text", nullable: false),
                ContactEmail = table.Column<string>(type: "text", nullable: false),
                ContactPhone = table.Column<string>(type: "text", nullable: false),
                WhatsApp = table.Column<string>(type: "text", nullable: true),
                Governorate = table.Column<string>(type: "text", nullable: false),
                PickupAddress = table.Column<string>(type: "text", nullable: true),
                FlatShippingFeePiasters = table.Column<long>(type: "bigint", nullable: false),
                Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                DeliveryEta = table.Column<string>(type: "text", nullable: false),
                ReturnPolicy = table.Column<string>(type: "text", nullable: true),
                PrivacyPolicy = table.Column<string>(type: "text", nullable: true),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_stores", x => x.Id);
                table.CheckConstraint("ck_stores_shipping_non_negative", "\"FlatShippingFeePiasters\" >= 0");
                table.ForeignKey(
                    name: "FK_stores_merchants_MerchantId",
                    column: x => x.MerchantId,
                    principalTable: "merchants",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "customers",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                FullName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Phone = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                AltPhone = table.Column<string>(type: "text", nullable: true),
                Email = table.Column<string>(type: "text", nullable: true),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_customers", x => x.Id);
                table.ForeignKey(
                    name: "FK_customers_stores_StoreId",
                    column: x => x.StoreId,
                    principalTable: "stores",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "products",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Slug = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Category = table.Column<string>(type: "text", nullable: false),
                Description = table.Column<string>(type: "text", nullable: true),
                PrimaryImageUrl = table.Column<string>(type: "text", nullable: true),
                GalleryUrls = table.Column<string>(type: "text", nullable: false),
                IsPublished = table.Column<bool>(type: "boolean", nullable: false),
                IsFeatured = table.Column<bool>(type: "boolean", nullable: false),
                IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_products", x => x.Id);
                table.ForeignKey(
                    name: "FK_products_stores_StoreId",
                    column: x => x.StoreId,
                    principalTable: "stores",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "store_payment_settings",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                PaymobCardEnabled = table.Column<bool>(type: "boolean", nullable: false),
                PublicKey = table.Column<string>(type: "text", nullable: true),
                SecretKeyEncrypted = table.Column<string>(type: "text", nullable: true),
                HmacSecretEncrypted = table.Column<string>(type: "text", nullable: true),
                CardIntegrationId = table.Column<string>(type: "text", nullable: true),
                UseFakeGateway = table.Column<bool>(type: "boolean", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_store_payment_settings", x => x.Id);
                table.ForeignKey(
                    name: "FK_store_payment_settings_stores_StoreId",
                    column: x => x.StoreId,
                    principalTable: "stores",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "store_wallets",
            columns: table => new
            {
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                BalancePiasters = table.Column<long>(type: "bigint", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_store_wallets", x => x.StoreId);
                table.ForeignKey(
                    name: "FK_store_wallets_stores_StoreId",
                    column: x => x.StoreId,
                    principalTable: "stores",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "wallet_entries",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                OrderId = table.Column<Guid>(type: "uuid", nullable: true),
                EntryType = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                AmountPiasters = table.Column<long>(type: "bigint", nullable: false),
                BalanceAfterPiasters = table.Column<long>(type: "bigint", nullable: false),
                DescriptionAr = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_wallet_entries", x => x.Id);
                table.ForeignKey(
                    name: "FK_wallet_entries_stores_StoreId",
                    column: x => x.StoreId,
                    principalTable: "stores",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "orders",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                OrderNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                CustomerId = table.Column<Guid>(type: "uuid", nullable: false),
                Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                PaymentStatus = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                NeedsRefund = table.Column<bool>(type: "boolean", nullable: false),
                NeedsRefundReason = table.Column<string>(type: "text", nullable: true),
                PrimaryPaymentAttemptId = table.Column<Guid>(type: "uuid", nullable: true),
                SubtotalPiasters = table.Column<long>(type: "bigint", nullable: false),
                ShippingFeePiasters = table.Column<long>(type: "bigint", nullable: false),
                TotalPiasters = table.Column<long>(type: "bigint", nullable: false),
                Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                ship_governorate = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                ship_area = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                ship_street = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                ship_building = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                ship_floor = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                ship_apartment = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                ship_notes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                PaidAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                CompletedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_orders", x => x.Id);
                table.CheckConstraint("ck_orders_amounts_non_negative", "\"SubtotalPiasters\" >= 0 AND \"ShippingFeePiasters\" >= 0 AND \"TotalPiasters\" >= 0");
                table.ForeignKey(
                    name: "FK_orders_customers_CustomerId",
                    column: x => x.CustomerId,
                    principalTable: "customers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_orders_stores_StoreId",
                    column: x => x.StoreId,
                    principalTable: "stores",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "product_variants",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                Sku = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                Size = table.Column<string>(type: "text", nullable: true),
                Color = table.Column<string>(type: "text", nullable: true),
                PricePiasters = table.Column<long>(type: "bigint", nullable: false),
                StockOnHand = table.Column<int>(type: "integer", nullable: false),
                StockReserved = table.Column<int>(type: "integer", nullable: false),
                WeightGrams = table.Column<int>(type: "integer", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_product_variants", x => x.Id);
                table.CheckConstraint("ck_variants_price_positive", "\"PricePiasters\" > 0");
                table.CheckConstraint("ck_variants_stock_non_negative", "\"StockOnHand\" >= 0 AND \"StockReserved\" >= 0 AND \"StockReserved\" <= \"StockOnHand\"");
                table.ForeignKey(
                    name: "FK_product_variants_products_ProductId",
                    column: x => x.ProductId,
                    principalTable: "products",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "order_items",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                OrderId = table.Column<Guid>(type: "uuid", nullable: false),
                ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                VariantId = table.Column<Guid>(type: "uuid", nullable: false),
                ProductNameSnapshot = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                VariantLabelSnapshot = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                SkuSnapshot = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                UnitPricePiasters = table.Column<long>(type: "bigint", nullable: false),
                Quantity = table.Column<int>(type: "integer", nullable: false),
                LineTotalPiasters = table.Column<long>(type: "bigint", nullable: false),
                UnitWeightGrams = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_order_items", x => x.Id);
                table.CheckConstraint("ck_order_items_qty_positive", "\"Quantity\" > 0 AND \"UnitPricePiasters\" > 0");
                table.ForeignKey(
                    name: "FK_order_items_orders_OrderId",
                    column: x => x.OrderId,
                    principalTable: "orders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "payment_attempts",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                OrderId = table.Column<Guid>(type: "uuid", nullable: false),
                Provider = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                AmountPiasters = table.Column<long>(type: "bigint", nullable: false),
                Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                ExternalIntentionId = table.Column<string>(type: "text", nullable: true),
                ExternalTransactionId = table.Column<string>(type: "text", nullable: true),
                CheckoutUrl = table.Column<string>(type: "text", nullable: true),
                FailureReason = table.Column<string>(type: "text", nullable: true),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_payment_attempts", x => x.Id);
                table.CheckConstraint("ck_payment_attempts_amount_positive", "\"AmountPiasters\" > 0");
                table.ForeignKey(
                    name: "FK_payment_attempts_orders_OrderId",
                    column: x => x.OrderId,
                    principalTable: "orders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "shipments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                OrderId = table.Column<Guid>(type: "uuid", nullable: false),
                Carrier = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                TrackingNumber = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                EtaFromUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                EtaToUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_shipments", x => x.Id);
                table.ForeignKey(
                    name: "FK_shipments_orders_OrderId",
                    column: x => x.OrderId,
                    principalTable: "orders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "stock_reservations",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                OrderId = table.Column<Guid>(type: "uuid", nullable: false),
                VariantId = table.Column<Guid>(type: "uuid", nullable: false),
                Quantity = table.Column<int>(type: "integer", nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                ExpiresAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_stock_reservations", x => x.Id);
                table.CheckConstraint("ck_reservations_qty_positive", "\"Quantity\" > 0");
                table.ForeignKey(
                    name: "FK_stock_reservations_orders_OrderId",
                    column: x => x.OrderId,
                    principalTable: "orders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_stock_reservations_product_variants_VariantId",
                    column: x => x.VariantId,
                    principalTable: "product_variants",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "shipment_events",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                ShipmentId = table.Column<Guid>(type: "uuid", nullable: false),
                Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                TitleAr = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                DescriptionAr = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                OccurredAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_shipment_events", x => x.Id);
                table.ForeignKey(
                    name: "FK_shipment_events_shipments_ShipmentId",
                    column: x => x.ShipmentId,
                    principalTable: "shipments",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_AspNetRoleClaims_RoleId",
            table: "AspNetRoleClaims",
            column: "RoleId");

        migrationBuilder.CreateIndex(
            name: "RoleNameIndex",
            table: "AspNetRoles",
            column: "NormalizedName",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_AspNetUserClaims_UserId",
            table: "AspNetUserClaims",
            column: "UserId");

        migrationBuilder.CreateIndex(
            name: "IX_AspNetUserLogins_UserId",
            table: "AspNetUserLogins",
            column: "UserId");

        migrationBuilder.CreateIndex(
            name: "IX_AspNetUserRoles_RoleId",
            table: "AspNetUserRoles",
            column: "RoleId");

        migrationBuilder.CreateIndex(
            name: "EmailIndex",
            table: "AspNetUsers",
            column: "NormalizedEmail");

        migrationBuilder.CreateIndex(
            name: "UserNameIndex",
            table: "AspNetUsers",
            column: "NormalizedUserName",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_customers_StoreId_Phone",
            table: "customers",
            columns: new[] { "StoreId", "Phone" });

        migrationBuilder.CreateIndex(
            name: "IX_idempotency_records_ExpiresAtUtc",
            table: "idempotency_records",
            column: "ExpiresAtUtc");

        migrationBuilder.CreateIndex(
            name: "IX_idempotency_records_StoreId_Scope_Key",
            table: "idempotency_records",
            columns: new[] { "StoreId", "Scope", "Key" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_merchants_Email",
            table: "merchants",
            column: "Email",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_order_items_OrderId",
            table: "order_items",
            column: "OrderId");

        migrationBuilder.CreateIndex(
            name: "IX_order_items_StoreId_OrderId",
            table: "order_items",
            columns: new[] { "StoreId", "OrderId" });

        migrationBuilder.CreateIndex(
            name: "IX_orders_CustomerId",
            table: "orders",
            column: "CustomerId");

        migrationBuilder.CreateIndex(
            name: "IX_orders_StoreId_OrderNumber",
            table: "orders",
            columns: new[] { "StoreId", "OrderNumber" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_orders_StoreId_Status_CreatedAtUtc",
            table: "orders",
            columns: new[] { "StoreId", "Status", "CreatedAtUtc" });

        migrationBuilder.CreateIndex(
            name: "IX_payment_attempts_OrderId",
            table: "payment_attempts",
            column: "OrderId");

        migrationBuilder.CreateIndex(
            name: "IX_payment_attempts_Status_CreatedAtUtc",
            table: "payment_attempts",
            columns: new[] { "Status", "CreatedAtUtc" });

        migrationBuilder.CreateIndex(
            name: "IX_payment_attempts_StoreId_OrderId",
            table: "payment_attempts",
            columns: new[] { "StoreId", "OrderId" });

        migrationBuilder.CreateIndex(
            name: "IX_payment_callbacks_Provider_ExternalTransactionId_IsPending_~",
            table: "payment_callbacks",
            columns: new[] { "Provider", "ExternalTransactionId", "IsPending", "IsSuccess" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_payment_callbacks_StoreId_PaymentAttemptId",
            table: "payment_callbacks",
            columns: new[] { "StoreId", "PaymentAttemptId" });

        migrationBuilder.CreateIndex(
            name: "IX_product_variants_ProductId",
            table: "product_variants",
            column: "ProductId");

        migrationBuilder.CreateIndex(
            name: "IX_product_variants_StoreId_ProductId",
            table: "product_variants",
            columns: new[] { "StoreId", "ProductId" });

        migrationBuilder.CreateIndex(
            name: "IX_product_variants_StoreId_Sku",
            table: "product_variants",
            columns: new[] { "StoreId", "Sku" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_products_StoreId_IsPublished_IsDeleted",
            table: "products",
            columns: new[] { "StoreId", "IsPublished", "IsDeleted" });

        migrationBuilder.CreateIndex(
            name: "IX_products_StoreId_Slug",
            table: "products",
            columns: new[] { "StoreId", "Slug" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_shipment_events_ShipmentId_OccurredAtUtc",
            table: "shipment_events",
            columns: new[] { "ShipmentId", "OccurredAtUtc" });

        migrationBuilder.CreateIndex(
            name: "IX_shipments_OrderId",
            table: "shipments",
            column: "OrderId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_shipments_StoreId_Status",
            table: "shipments",
            columns: new[] { "StoreId", "Status" });

        migrationBuilder.CreateIndex(
            name: "IX_shipments_TrackingNumber",
            table: "shipments",
            column: "TrackingNumber",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_stock_reservations_OrderId",
            table: "stock_reservations",
            column: "OrderId");

        migrationBuilder.CreateIndex(
            name: "IX_stock_reservations_Status_ExpiresAtUtc",
            table: "stock_reservations",
            columns: new[] { "Status", "ExpiresAtUtc" });

        migrationBuilder.CreateIndex(
            name: "IX_stock_reservations_StoreId_OrderId",
            table: "stock_reservations",
            columns: new[] { "StoreId", "OrderId" });

        migrationBuilder.CreateIndex(
            name: "IX_stock_reservations_VariantId",
            table: "stock_reservations",
            column: "VariantId");

        migrationBuilder.CreateIndex(
            name: "IX_store_payment_settings_StoreId",
            table: "store_payment_settings",
            column: "StoreId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_stores_MerchantId",
            table: "stores",
            column: "MerchantId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_stores_Slug",
            table: "stores",
            column: "Slug",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_wallet_entries_OrderId_EntryType",
            table: "wallet_entries",
            columns: new[] { "OrderId", "EntryType" },
            unique: true,
            filter: "\"OrderId\" IS NOT NULL");

        migrationBuilder.CreateIndex(
            name: "IX_wallet_entries_StoreId_CreatedAtUtc",
            table: "wallet_entries",
            columns: new[] { "StoreId", "CreatedAtUtc" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "AspNetRoleClaims");

        migrationBuilder.DropTable(
            name: "AspNetUserClaims");

        migrationBuilder.DropTable(
            name: "AspNetUserLogins");

        migrationBuilder.DropTable(
            name: "AspNetUserRoles");

        migrationBuilder.DropTable(
            name: "AspNetUserTokens");

        migrationBuilder.DropTable(
            name: "idempotency_records");

        migrationBuilder.DropTable(
            name: "order_items");

        migrationBuilder.DropTable(
            name: "payment_attempts");

        migrationBuilder.DropTable(
            name: "payment_callbacks");

        migrationBuilder.DropTable(
            name: "shipment_events");

        migrationBuilder.DropTable(
            name: "stock_reservations");

        migrationBuilder.DropTable(
            name: "store_payment_settings");

        migrationBuilder.DropTable(
            name: "store_wallets");

        migrationBuilder.DropTable(
            name: "wallet_entries");

        migrationBuilder.DropTable(
            name: "AspNetRoles");

        migrationBuilder.DropTable(
            name: "AspNetUsers");

        migrationBuilder.DropTable(
            name: "shipments");

        migrationBuilder.DropTable(
            name: "product_variants");

        migrationBuilder.DropTable(
            name: "orders");

        migrationBuilder.DropTable(
            name: "products");

        migrationBuilder.DropTable(
            name: "customers");

        migrationBuilder.DropTable(
            name: "stores");

        migrationBuilder.DropTable(
            name: "merchants");
    }
}
