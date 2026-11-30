CREATE TABLE "game_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"game" varchar(32) NOT NULL,
	"score" integer NOT NULL,
	"wpm" real DEFAULT 0 NOT NULL,
	"accuracy" real DEFAULT 0 NOT NULL,
	"level" integer DEFAULT 0 NOT NULL,
	"duration_sec" real DEFAULT 0 NOT NULL,
	"placement" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mode" varchar(16) NOT NULL,
	"mode_value" integer DEFAULT 0 NOT NULL,
	"wpm" real NOT NULL,
	"raw_wpm" real NOT NULL,
	"accuracy" real NOT NULL,
	"consistency" real DEFAULT 0 NOT NULL,
	"correct_chars" integer DEFAULT 0 NOT NULL,
	"incorrect_chars" integer DEFAULT 0 NOT NULL,
	"extra_chars" integer DEFAULT 0 NOT NULL,
	"missed_chars" integer DEFAULT 0 NOT NULL,
	"duration_sec" real NOT NULL,
	"punctuation" boolean DEFAULT false NOT NULL,
	"numbers" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_achievements" (
	"user_id" uuid NOT NULL,
	"achievement_id" varchar(48) NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_achievements_user_id_achievement_id_pk" PRIMARY KEY("user_id","achievement_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"username" varchar(24) NOT NULL,
	"password_hash" text NOT NULL,
	"avatar" varchar(16) DEFAULT '🦊' NOT NULL,
	"avatar_color" varchar(16) DEFAULT '#7c5cff' NOT NULL,
	"bio" varchar(160) DEFAULT '' NOT NULL,
	"country" varchar(2),
	"xp" integer DEFAULT 0 NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"best_wpm" real DEFAULT 0 NOT NULL,
	"rating" real DEFAULT 0 NOT NULL,
	"tests_completed" integer DEFAULT 0 NOT NULL,
	"stats" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "game_scores" ADD CONSTRAINT "game_scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "games_board_idx" ON "game_scores" USING btree ("game","score");--> statement-breakpoint
CREATE INDEX "games_user_created_idx" ON "game_scores" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "results_user_created_idx" ON "test_results" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "results_board_idx" ON "test_results" USING btree ("mode","mode_value","wpm");--> statement-breakpoint
CREATE INDEX "results_created_idx" ON "test_results" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_idx" ON "users" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_lower_idx" ON "users" USING btree (lower("username"));--> statement-breakpoint
CREATE INDEX "users_xp_idx" ON "users" USING btree ("xp");--> statement-breakpoint
CREATE INDEX "users_rating_idx" ON "users" USING btree ("rating");