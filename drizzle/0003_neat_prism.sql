CREATE TABLE "recipe_image" (
	"recipe_id" uuid PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "subtitle" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "tags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "rating" integer;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "difficulty" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "servings" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "preparation_time" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "cooking_time" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "rest_time" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "preparations" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "has_image" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe_image" ADD CONSTRAINT "recipe_image_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;