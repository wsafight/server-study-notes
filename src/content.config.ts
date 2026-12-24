import { defineCollection } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { z } from 'astro/zod';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema({
			extend: z.object({
				level: z.enum(['入门', '进阶', '深入']).optional(),
				appliesTo: z.string().optional(),
				lab: z.string().optional(),
				output: z.string().optional(),
			}),
		}),
	}),
};
