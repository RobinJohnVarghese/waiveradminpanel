"use client";
import 'react-datepicker/dist/react-datepicker.css';

import axios from "axios";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import ReactDatePicker from 'react-datepicker';

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ImageInput from "@/components/custom-component/image-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, } from "@/components/ui/form";

import { CabRideCostType, Location, ReceiverType, } from "@/lib/types";
import { formatImageUrl, getBackendBaseUrl } from "@/utils/helper";
import dayjs from 'dayjs';

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;


interface NotificationInitialData {
  id?: string;
  receiver?: string | number | null;
  location?: string | number | null;
  send_time?: string | null;
  notification_status?: string | null;
  image?: string | null;
  image_url?: string | null;
  content?: string | null;
}

interface Props {
  initialData?: NotificationInitialData;
  locations: Location[];
  receiverTypes: ReceiverType[];
}

export const NotificationForm = ({
  initialData,
  locations,
  receiverTypes,
}: Props) => {
  const session = useSession();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const promptSchema = z.object({
    id: z.string().optional(),
    receiver: z.string().min(1, "Please select receiver"),
    location: z.string().optional().default(""),
    send_time: z.string().optional().default(""),
    notification_status: z.string().default("ATV"),
    image: z.any().optional(),
    content: z.string().trim().min(1, "Push message is required"),
  });

  const defaultValues = {
    id: initialData?.id ? String(initialData.id) : undefined,
    receiver: initialData?.receiver ? String(initialData.receiver) : "",
    location: initialData?.location ? String(initialData.location) : "",
    send_time: initialData?.send_time || "",
    notification_status: initialData?.notification_status || "ATV",
    image: initialData?.image_url || initialData?.image || undefined,
    content: initialData?.content || "",
  };
  type FormData = z.infer<typeof promptSchema>;
  const form = useForm<FormData>({
    resolver: zodResolver(promptSchema),
    defaultValues,
  });
  const { setValue, watch, formState: { errors }, } = form

  async function onSubmit(data: FormData) {
    setIsLoading(true);
    const formData = new FormData();
    if (data.image instanceof File) {
      formData.append("image", data.image);
    }
    if (initialData?.id) {
      formData.append("id", initialData.id);
    }
    formData.append("receiver", data.receiver);
    if (data.location) {
      formData.append("location", data.location);
    }
    if (data.send_time) {
      formData.append("send_time", data.send_time);
    }
    formData.append("notification_status", data.notification_status);
    formData.append("content", data.content);

    const url = `${getBackendBaseUrl()}/api/v1/staff/push-notification/`;
    try {
      if (initialData?.id) {
        await axios.put(url, formData, {
          headers: {
            Authorization: `Bearer ${session.data?.accessToken}`,
          },
        });
      } else {
        await axios.post(url, formData, {
          headers: {
            Authorization: `Bearer ${session.data?.accessToken}`,
          },
        });
      }
      toast.success("Notification saved");
      router.push("/notification");
      router.refresh();
    } catch (error: any) {
      const apiMsg =
        error?.response?.data?.message ||
        "Failed to save notification";
      toast.error(apiMsg);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid grid-cols-3 gap-3">
          <FormField
            control={form.control}
            name="receiver"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Send To</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {receiverTypes &&
                      receiverTypes.length > 0 &&
                      receiverTypes.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                          {item.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>

                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {locations &&
                      locations.length > 0 &&
                      locations.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                          {item.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>

                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="send_time"
            render={({ field: { onChange, value, ...fields } }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Date & Time</FormLabel>
                <ReactDatePicker
                  selected={watch('send_time') ? new Date(watch('send_time')) : null} 
                  onChange={(date: Date | null) => {
                    if (date && date instanceof Date && !isNaN(date.getTime())) {
                      setValue('send_time', date.toISOString());
                    } else {
                      console.error("Invalid date selected");
                    }
                  }}
                  showTimeSelect
                  timeFormat="HH:mm"
                  timeIntervals={15}
                  dateFormat="yyyy-MM-dd'T'HH:mm:ssXXX" // ISO 8601 format
                  isClearable
                  className="w-full rounded-md"
                  minDate={new Date()}
                  customInput={<Input placeholder="Select date & time" {...fields} value={dayjs(value).format('DD-MM-YYYY HH:mm')} />}
                />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="notification_status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notification status</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="ATV">Active</SelectItem>
                    <SelectItem value="BCD">Blocked</SelectItem>
                  </SelectContent>
                </Select>

                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="my-4">
          <ImageInput
            label='Image'
            name={`image`}
            src={
              ((watch('image') instanceof File) && URL.createObjectURL((watch('image')) as any)) ||
              (watch(`image`) &&
                formatImageUrl(watch(`image`))) ||
              null
            }
            onChange={(event: any) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
                toast.error("Unsupported format. Use JPG, PNG, WEBP, or GIF.");
                return;
              }
              if (file.size > MAX_IMAGE_BYTES) {
                toast.error("Image size must not exceed 10 MB.");
                return;
              }
              setValue(`image`, file);
            }}

            errorMessage={errors?.image?.message as string}
          />
          {/* {!initialData?.image ? (
            <>
              <Label
                className={cn(
                  buttonVariants({ variant: "secondary" }),
                  "cursor-pointer h-[100px] w-[100px]"
                )}
                htmlFor="upload"
              >
                <div className="flex flex-row items-center space-x-4">
                  <PlusIcon />
                </div>
              </Label>
              <input
                onChange={(e) =>
                  setSelectedImage(
                    e.target.files ? e.target.files[0] : undefined
                  )
                }
                className="hidden"
                id="upload"
                type="file"
              />
            </>
          ) : (
            <ImageWidget
              value={`${process.env.BACKEND_URL}/${initialData?.image}` || ""}
              id={initialData.id}
            />
          )} */}
        </div>

        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem className="mb-4">
              <FormLabel>Push Message</FormLabel>
              <Textarea
                placeholder="Push Message"
                {...field}
                className="h-20"
              />
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex flex-col items-end w-full">
          <Button disabled={isLoading} className="w-[100px] rounded-full" variant="default">
            {isLoading ? "Saving..." : "Submit"}
          </Button>
        </div>
      </form>
    </Form>
  );
};
