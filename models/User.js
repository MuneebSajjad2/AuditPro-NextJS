import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Department from "./Department.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "User name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },

    role: {
      type: String,
      required: true,
      enum: [
        "SUPER_ADMIN",
        "AUDIT_HEAD",
        "AUDITOR",
        "DEPARTMENT_HEAD",
        "ACTION_OWNER",
      ],
    },

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",

      // Required only for these roles
      required: function () {
        return ["AUDITOR", "DEPARTMENT_HEAD", "ACTION_OWNER"].includes(
          this.role,
        );
      },

      // Prevent home departments for these roles
      validate: [
        {
          validator: function (value) {
            const noDepartmentRoles = ["SUPER_ADMIN", "AUDIT_HEAD"];

            if (noDepartmentRoles.includes(this.role)) {
              return value == null;
            }

            return true;
          },
          message: "This role cannot have a home department.",
        },
        {
          validator: async function (value) {
            if (this.role !== "AUDITOR") {
              return true;
            }
            if (this.role === "AUDITOR") {
              if (!value) return false;

              const homeDepartment =
                await Department.findById(value).select("code");
              if (!homeDepartment || homeDepartment.code !== "IA") {
                return false;
              }
            }
            return true;
          },
          message:
            "Auditors must have the Internal Audit department as their home department.",
        },
        {
          validator: async function (value) {
            if (
              this.role === "DEPARTMENT_HEAD" ||
              this.role === "ACTION_OWNER"
            ) {
              if (!value) return false;

              const department =
                await Department.findById(value).select("code");

              return department !== null && department.code !== "IA";
            }

            return true;
          },
          message:
            "Department Heads and Action Owners must have an existing department other than Internal Audit.",
        },
      ],
    },

    assignedDepartments: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Department",
        },
      ],
      default: [],

      validate: [
        {
          validator: function (departments) {
            // Only Auditors can have additional assignments
            if (this.role !== "AUDITOR") {
              return departments.length === 0;
            }

            // Prevent duplicate department assignments
            const ids = departments.map((id) => id.toString());

            return new Set(ids).size === ids.length;
          },
          message: "Only Auditors can have unique assigned departments.",
        },
        {
          validator: async function (departments) {
            if (this.role !== "AUDITOR") {
              return true;
            }

            for (const deptId of departments) {
              const department =
                await Department.findById(deptId).select("code");

              if (!department || department.code === "IA") {
                return false;
              }
              //Reject the home department ID with objectId comparison to avoid issues with ObjectId types
              if (this.department && department._id.equals(this.department)) {
                return false;
              }
            }

            return true;
          },
        },
        
      ],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// Compare login password with stored hash
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Prevent model recompilation in Next.js
const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
