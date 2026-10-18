import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

async function uid() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const id = await uid();
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const trendsQuery = queryOptions({
  queryKey: ["trends"],
  queryFn: async () => {
    const { data, error } = await supabase.from("trend_videos").select("*").order("views", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const collectionsQuery = queryOptions({
  queryKey: ["video-collections"],
  queryFn: async () => {
    const id = await uid();
    const { data, error } = await supabase.from("video_collections").select("video_id,created_at").eq("user_id", id).order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const ideasQuery = queryOptions({
  queryKey: ["ideas"],
  queryFn: async () => {
    const { data, error } = await supabase.from("ideas").select("*").order("starred", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const scriptsQuery = queryOptions({
  queryKey: ["scripts"],
  queryFn: async () => {
    const { data, error } = await supabase.from("scripts").select("*").order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const scriptQuery = (id: string) =>
  queryOptions({
    queryKey: ["script", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("scripts").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

export { uid };
