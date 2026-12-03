import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { clamp, type AuthUser, type TeacherProfileData } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { profileApi } from "@/features/profile/api";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const PREVIEW_SIZE = 288;
const OUTPUT_SIZE = 512;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

interface SourceImage {
  url: string;
  image: HTMLImageElement;
  width: number;
  height: number;
}

export function AvatarUploader({ user, className }: { user: AuthUser; className?: string }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);

  const [cropOpen, setCropOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [source, setSource] = useState<SourceImage | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const updateCachedUser = (nextUser: AuthUser) => {
    setUser(nextUser);
    queryClient.setQueryData<TeacherProfileData | undefined>(["profile", "me"], (current) =>
      current ? { ...current, user: nextUser } : current,
    );
  };

  const clearCrop = () => {
    setSource((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    dragRef.current = null;
  };

  useEffect(() => () => clearCrop(), []);

  const coverScale = source
    ? Math.max(PREVIEW_SIZE / source.width, PREVIEW_SIZE / source.height)
    : 1;
  const displayWidth = source ? source.width * coverScale * zoom : 0;
  const displayHeight = source ? source.height * coverScale * zoom : 0;
  const maxOffsetX = Math.max(0, (displayWidth - PREVIEW_SIZE) / 2);
  const maxOffsetY = Math.max(0, (displayHeight - PREVIEW_SIZE) / 2);

  const uploadMutation = useMutation({
    mutationFn: (dataUrl: string) => profileApi.updateAvatar({ dataUrl }),
    onSuccess: (result) => {
      updateCachedUser(result.user);
      toast.success("Profile photo updated", result.message);
      setCropOpen(false);
      clearCrop();
    },
    onError: (error) => toast.error("Could not save the photo", errorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: () => profileApi.removeAvatar(),
    onSuccess: (result) => {
      updateCachedUser(result.user);
      toast.success("Profile photo removed", result.message);
      setRemoveOpen(false);
    },
    onError: (error) => toast.error("Could not remove the photo", errorMessage(error)),
  });

  const openFilePicker = () => fileInputRef.current?.click();

  const handleFile = (file: File | undefined) => {
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      toast.error("Unsupported image", "Choose a JPEG, PNG, or WebP photo.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("Photo is too large", "Choose an image smaller than 8 MB.");
      return;
    }

    clearCrop();
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        URL.revokeObjectURL(url);
        toast.error("Could not read that image", "Try a different photo.");
        return;
      }
      setSource({
        url,
        image,
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCropOpen(true);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error("Could not read that image", "Try a different photo.");
    };

    image.src = url;
  };

  const handleCropOpenChange = (open: boolean) => {
    setCropOpen(open);
    if (!open) clearCrop();
  };

  const changeZoom = (nextZoom: number) => {
    setZoom(nextZoom);
    if (!source) return;

    const scale = Math.max(PREVIEW_SIZE / source.width, PREVIEW_SIZE / source.height) * nextZoom;
    const nextMaxX = Math.max(0, (source.width * scale - PREVIEW_SIZE) / 2);
    const nextMaxY = Math.max(0, (source.height * scale - PREVIEW_SIZE) / 2);
    setOffset((current) => ({
      x: clamp(current.x, -nextMaxX, nextMaxX),
      y: clamp(current.y, -nextMaxY, nextMaxY),
    }));
  };

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const moveDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    setOffset({
      x: clamp(drag.originX + event.clientX - drag.startX, -maxOffsetX, maxOffsetX),
      y: clamp(drag.originY + event.clientY - drag.startY, -maxOffsetY, maxOffsetY),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const saveCrop = () => {
    if (!source || uploadMutation.isPending) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
      toast.error("Could not prepare the photo", "Try a different browser.");
      return;
    }

    const outputScale = Math.max(OUTPUT_SIZE / source.width, OUTPUT_SIZE / source.height) * zoom;
    const drawWidth = source.width * outputScale;
    const drawHeight = source.height * outputScale;
    const ratio = OUTPUT_SIZE / PREVIEW_SIZE;
    const x = OUTPUT_SIZE / 2 - drawWidth / 2 + offset.x * ratio;
    const y = OUTPUT_SIZE / 2 - drawHeight / 2 + offset.y * ratio;

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    context.drawImage(source.image, x, y, drawWidth, drawHeight);

    uploadMutation.mutate(canvas.toDataURL("image/jpeg", 0.88));
  };

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="relative">
        <Avatar
          name={user.fullName}
          size="lg"
          src={user.avatarUrl}
          className="h-24 w-24 text-2xl ring-white/25"
        />
        <button
          type="button"
          onClick={openFilePicker}
          className="absolute -bottom-1 -right-1 rounded-full bg-white p-2 text-brand-700 shadow-lg transition hover:bg-brand-50"
          aria-label={user.avatarUrl ? "Change profile photo" : "Add profile photo"}
        >
          <Camera className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="outline" onClick={openFilePicker}>
          {user.avatarUrl ? (
            <>
              <Camera className="h-3.5 w-3.5" />
              Change photo
            </>
          ) : (
            <>
              <ImagePlus className="h-3.5 w-3.5" />
              Add photo
            </>
          )}
        </Button>
        {user.avatarUrl ? (
          <Button
            size="sm"
            variant="ghost"
            className="text-white/80 hover:bg-white/10 hover:text-white"
            onClick={() => setRemoveOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </Button>
        ) : null}
      </div>

      <p className="text-[11px] text-brand-100/80">Square crop · saved at 512 × 512</p>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      <Dialog open={cropOpen} onOpenChange={handleCropOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crop your profile photo</DialogTitle>
            <DialogDescription>
              Drag the photo to reposition it, then zoom until your face fits the circle.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div
              className="relative mx-auto h-72 w-72 cursor-grab touch-none overflow-hidden rounded-full bg-slate-900 shadow-inner active:cursor-grabbing"
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              {source ? (
                <img
                  src={source.url}
                  alt="Crop preview"
                  draggable={false}
                  className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
                  style={{
                    width: displayWidth,
                    height: displayHeight,
                    marginLeft: -displayWidth / 2,
                    marginTop: -displayHeight / 2,
                    transform: `translate(${offset.x}px, ${offset.y}px)`,
                  }}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-white/40">
                  <ImagePlus className="h-10 w-10" />
                </div>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Zoom</span>
                <span>{Math.round(zoom * 100)}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(event) => changeZoom(Number(event.target.value))}
                className="h-2 w-full cursor-pointer accent-brand-600"
                aria-label="Zoom profile photo"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => handleCropOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={saveCrop} loading={uploadMutation.isPending} disabled={!source}>
              <Camera className="h-4 w-4" />
              Save photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove your profile photo?</DialogTitle>
            <DialogDescription>
              Your initials will be shown instead. You can upload a new photo at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveOpen(false)}>
              Keep photo
            </Button>
            <Button
              variant="danger"
              loading={removeMutation.isPending}
              onClick={() => removeMutation.mutate()}
            >
              <Trash2 className="h-4 w-4" />
              Remove photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
