import { useEffect, useState } from 'react'
import Cropper from 'react-easy-crop'
import type { Area, Point } from 'react-easy-crop'
import { CropIcon } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldError,
  Slider,
  Spinner,
} from '#/components'
import { cropToSquareFile } from './avatar-crop'

/**
 * The crop step of the avatar upload (spec 22): the picked file is framed to a square before it
 * is stored, so the user decides what the avatar shows instead of a center crop. Drag
 * repositions; pinch, wheel or the slider zoom. Cancelling keeps whatever the form already had;
 * "Use this image" hands the cropped square to the form, which uploads it on save.
 *
 * @param file - the originally picked file, or `null` when the dialog is closed. The dialog
 * owns that file's object URL and revokes it.
 */
export function AvatarCropDialog({
  file,
  onCropped,
  onClose,
}: {
  file: File | null
  onCropped: (file: File) => void
  onClose: () => void
}) {
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Create and revoke the preview URL per picked file (setup creates, cleanup revokes).
  useEffect(() => {
    if (!file) {
      setSrc(null)
      return
    }
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setError(null)
    setArea(null)
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const apply = async () => {
    if (!file || !area) return
    setWorking(true)
    setError(null)
    try {
      onCropped(await cropToSquareFile(file, area))
    } catch {
      setError('Couldn’t read the image — try another file.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <Dialog
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Crop the image</DialogTitle>
          <DialogDescription>
            Drag to reposition, pinch or slide to zoom — the square is what the
            avatar will show.
          </DialogDescription>
        </DialogHeader>
        <div className="relative aspect-square w-full overflow-hidden rounded-[18px] bg-muted">
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={1}
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, pixels) => setArea(pixels)}
            />
          )}
        </div>
        <div className="flex items-center gap-3">
          <CropIcon
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <Slider
            value={[zoom]}
            min={1}
            max={3}
            step={0.01}
            onValueChange={([value]) => setZoom(value)}
            aria-label="Zoom"
          />
        </div>
        <FieldError>{error}</FieldError>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void apply()} disabled={working || !area}>
            {working && <Spinner data-icon="inline-start" />}
            {working ? 'Cropping…' : 'Use this image'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
