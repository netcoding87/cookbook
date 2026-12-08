CREATE TABLE "recipe_share" (
	"recipe_id" uuid PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	CONSTRAINT "recipe_share_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "recipe_share" ADD CONSTRAINT "recipe_share_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;