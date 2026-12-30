import adminApi from '../../api/admin';

export default async function getCurrentRelease(params, options) {
  const stages = await Promise.all(
    ['production', 'preview'].map(async stage => {
      const data = await adminApi.listStageReleases({ ...params, stage, currentOnly: true }, options);
      const release = data.releases?.find(item => item.current);
      return { managed: data.managed, current: release?.id && { ...release, stage }, url: data.url };
    }),
  );
  return stages.find(item => item.current) || { managed: stages.some(item => item.managed), current: null };
}
