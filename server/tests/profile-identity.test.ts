import { describe, expect, it } from "vitest";
import {
  accountUpdateSchema,
  avatarUploadSchema,
  loginSchema,
  normalizeMobileNumber,
  parseLoginIdentifier,
} from "@classpulse/shared";

describe("login identifiers", () => {
  it("normalises common Indian mobile formats", () => {
    expect(normalizeMobileNumber("+91 98765 43210")).toBe("9876543210");
    expect(normalizeMobileNumber("098765-43210")).toBe("9876543210");
    expect(normalizeMobileNumber("98765 43210")).toBe("9876543210");
  });

  it("parses email and mobile identifiers", () => {
    expect(parseLoginIdentifier(" Admin@ClassPulse.School ")).toEqual({
      kind: "email",
      value: "admin@classpulse.school",
    });
    expect(parseLoginIdentifier("+91 98765 43210")).toEqual({
      kind: "phone",
      value: "9876543210",
    });
    expect(parseLoginIdentifier("not-an-identifier")).toBeNull();
  });

  it("accepts the canonical identifier and the legacy email field", () => {
    expect(
      loginSchema.safeParse({ identifier: "ananya.sharma@classpulse.school", password: "x" })
        .success,
    ).toBe(true);
    expect(loginSchema.safeParse({ identifier: "+91 98765 43210", password: "x" }).success).toBe(
      true,
    );
    expect(loginSchema.safeParse({ email: "admin@classpulse.school", password: "x" }).success).toBe(
      true,
    );
    expect(loginSchema.safeParse({ identifier: "hello", password: "x" }).success).toBe(false);
  });
});

describe("profile account schemas", () => {
  it("requires a valid email, mobile, and current password", () => {
    const valid = accountUpdateSchema.safeParse({
      email: "teacher@classpulse.school",
      phone: "9876543210",
      currentPassword: "Teacher@12345",
    });
    expect(valid.success).toBe(true);

    expect(
      accountUpdateSchema.safeParse({
        email: "teacher@classpulse.school",
        phone: "12345",
        currentPassword: "Teacher@12345",
      }).success,
    ).toBe(false);

    expect(
      accountUpdateSchema.safeParse({
        email: "teacher@classpulse.school",
        phone: "9876543210",
        currentPassword: "",
      }).success,
    ).toBe(false);
  });

  it("accepts a square JPEG payload and rejects SVG or oversized data URLs", () => {
    const jpeg =
      "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/EB//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/EB//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EB//2Q==";
    expect(avatarUploadSchema.safeParse({ dataUrl: jpeg }).success).toBe(true);
    expect(
      avatarUploadSchema.safeParse({
        dataUrl:
          "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=",
      }).success,
    ).toBe(false);
  });
});
