import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { collectionsQuery, uid } from "@/lib/queries";

export function CollectVideoButton({ videoId }: { videoId: string }) {
  const { data: collections = [], isPending, isError } = useQuery(collectionsQuery);
  const collected = collections.some((item) => item.video_id === videoId);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () => {
      const userId = await uid();
      const { error } = collected
        ? await supabase.from("video_collections").delete().eq("user_id", userId).eq("video_id", videoId)
        : await supabase.from("video_collections").upsert({ user_id: userId, video_id: videoId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: collectionsQuery.queryKey });
      toast.success(collected ? "Removed from collection" : "Video collected");
    },
    onError: () => toast.error("Couldn't update your collection. Please try again."),
  });
  return (
    <Button variant={collected ? "ink" : "outline"} size="sm" aria-pressed={collected}
      disabled={mutation.isPending || isPending || isError} onClick={() => mutation.mutate()}>
      {mutation.isPending ? <Loader2 className="animate-spin" /> : collected ? <BookmarkCheck /> : <Bookmark />}
      {collected ? "Collected" : "Collect"}
    </Button>
  );
}