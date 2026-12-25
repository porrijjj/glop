export default {
  measure(file) {
    const { stripes } = JSON.parse(file.read(0, file.size).toString());
    return { width: 960, height: 640, more: { stripes } };
  },
};
