// Per-batch coordinates, matching Three's Sphere.applyMatrix4. The
// scratch transforms and output order are shared by all batches. Only
// the bounding spheres and the previous visibility masks persist.
namespace {
using U = unsigned;
using V = float __attribute__((ext_vector_type(4)));
struct Matrix { V a, b, c, d; };
struct Block { V x, y, z, r; };
constexpr U capacity = 32768, batch = 4096;
Matrix input[batch];
Block boxes[capacity/4];
V planes[6];
unsigned char last[capacity/4];
U indices[batch];

float larger(float a, float b) { return a>b ? a : b; }
float norm2(V v) { return v.x*v.x + v.y*v.y + v.z*v.z; }
}
#define EXPORT(name) extern "C" __attribute__((export_name(#name)))
EXPORT(limit) U limit() { return capacity; }
EXPORT(width) U width() { return batch; }
EXPORT(transforms) Matrix* transforms() { return input; }
EXPORT(clip) V* clip() { return planes; }
EXPORT(order) U* order() { return indices; }

EXPORT(place) void place(U first, U n, float x, float y, float z, float radius, float pad, U fresh) {
  if (first % 4 || n > batch || first > capacity - n) return;
  for (U i=0; i<n; ++i) {
    const auto& m=input[i];
    V p = m.a*x + m.b*y + m.c*z + m.d;
    float scale = __builtin_sqrtf(larger(norm2(m.a),
                    larger(norm2(m.b),norm2(m.c))));
    auto& b=boxes[(first+i)/4];
    b.x[i%4]=p.x; b.y[i%4]=p.y; b.z[i%4]=p.z;
    b.r[i%4]=scale*radius + pad + .001f;
    if (fresh) last[(first+i)/4]=15;
  }
}

// Visible first, in capture order. Hidden instances follow, so a shadow,
// mirror or stone inspection still has every original instance and ID.
// A bit above the count signals that the vertex attributes need repacking.
EXPORT(selectEye) U selectEye(U first, U n) {
  if (first % 4 || n > batch || first > capacity - n) return 0;
  U visible=0, dirty=0;
  for (U i=0; i<n; i+=4) {
    const auto& b=boxes[(first+i)/4];
    auto keep=b.r>=0.f;
    for (V p:planes)
      keep &= b.x*p.x + b.y*p.y + b.z*p.z + p.w >= -b.r;
    U lanes = n-i >= 4 ? 15u : (1u<<(n-i))-1;
    U bits=__builtin_wasm_bitmask_i32x4(keep) & lanes;
    auto& old=last[(first+i)/4];
    dirty |= (old^bits)&lanes;
    old=bits;
    // Avoid a popcount library dependency.
    for (U mask=bits; mask; mask&=mask-1) ++visible;
  }
  if (!dirty || !visible) return visible;
  U head=0, tail=visible;
  for (U i=0; i<n; ++i) {
    const bool keep=last[(first+i)/4] & (1u<<(i%4));
    indices[keep ? head++ : tail++]=i;
  }
  return visible | 0x10000;
}
