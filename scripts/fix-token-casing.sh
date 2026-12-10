#!/usr/bin/env bash
# TAVYRA — token reference normalizer.
# CSS custom properties are case-sensitive; the generated token pipeline emits
# kebab-case (lowercase) names while some consumers referenced camelCase names.
# This rewrites every broken reference to its canonical generated name.
set -euo pipefail
cd /home/z/my-project

FILES=$(grep -rl 'var(--tvy-' src/ --include='*.tsx' --include='*.ts' --include='*.css')

declare -a MAP=(
  # brand / action
  's/--tvy-color-action-dangerHover/--tvy-color-action-dangerhover/g'
  's/--tvy-color-action-primaryActive/--tvy-color-action-primaryactive/g'
  's/--tvy-color-action-primaryHover/--tvy-color-action-primaryhover/g'
  's/--tvy-color-action-secondaryHover/--tvy-color-action-secondaryhover/g'
  's/--tvy-color-brand-accentStrong/--tvy-color-brand-accentstrong/g'
  's/--tvy-color-brand-accentSubtle/--tvy-color-brand-accentsubtle/g'
  's/--tvy-color-brand-accentText/--tvy-color-brand-accenttext/g'
  # status
  's/--tvy-color-status-dangerBg/--tvy-color-status-dangerbg/g'
  's/--tvy-color-status-dangerBorder/--tvy-color-status-dangerborder/g'
  's/--tvy-color-status-dangerFg/--tvy-color-status-dangerfg/g'
  's/--tvy-color-status-infoBg/--tvy-color-status-infobg/g'
  's/--tvy-color-status-infoBorder/--tvy-color-status-infoborder/g'
  's/--tvy-color-status-infoFg/--tvy-color-status-infofg/g'
  's/--tvy-color-status-pendingBg/--tvy-color-status-pendingbg/g'
  's/--tvy-color-status-pendingBorder/--tvy-color-status-pendingborder/g'
  's/--tvy-color-status-pendingFg/--tvy-color-status-pendingfg/g'
  's/--tvy-color-status-successBg/--tvy-color-status-successbg/g'
  's/--tvy-color-status-successBorder/--tvy-color-status-successborder/g'
  's/--tvy-color-status-successFg/--tvy-color-status-successfg/g'
  's/--tvy-color-status-warningBg/--tvy-color-status-warningbg/g'
  's/--tvy-color-status-warningBorder/--tvy-color-status-warningborder/g'
  's/--tvy-color-status-warningFg/--tvy-color-status-warningfg/g'
  # component tokens (no hyphen before size word)
  's/--tvy-comp-button-height-sm/--tvy-comp-button-heightsm/g'
  's/--tvy-comp-button-height-md/--tvy-comp-button-heightmd/g'
  's/--tvy-comp-button-height-lg/--tvy-comp-button-heightlg/g'
  # gradients
  's/--tvy-gradient-abyssMineral/--tvy-gradient-abyssmineral/g'
  's/--tvy-gradient-alertControlled/--tvy-gradient-alertcontrolled/g'
  's/--tvy-gradient-intelligenceField/--tvy-gradient-intelligencefield/g'
  's/--tvy-gradient-livingSignal/--tvy-gradient-livingsignal/g'
  's/--tvy-gradient-mineralDepth/--tvy-gradient-mineraldepth/g'
  's/--tvy-gradient-networkFlow/--tvy-gradient-networkflow/g'
  's/--tvy-gradient-porcelainAtmosphere/--tvy-gradient-porcelainatmosphere/g'
  's/--tvy-gradient-relayResolution/--tvy-gradient-relayresolution/g'
  # typography
  's/--tvy-typography-letterSpacing-/--tvy-typography-letterspacing-/g'
  's/--tvy-typography-lineHeight-/--tvy-typography-lineheight-/g'
  's/--tvy-typography-size-bodyL\b/--tvy-typography-size-bodyl/g'
  's/--tvy-typography-size-bodyM\b/--tvy-typography-size-bodym/g'
  's/--tvy-typography-size-bodyS\b/--tvy-typography-size-bodys/g'
  's/--tvy-typography-size-displayL\b/--tvy-typography-size-displayl/g'
  's/--tvy-typography-size-displayXl\b/--tvy-typography-size-displayxl/g'
  's/--tvy-typography-size-monoS\b/--tvy-typography-size-monos/g'
)

echo "Files touched: $FILES"
for f in $FILES; do
  for m in "${MAP[@]}"; do
    sed -i "$m" "$f"
  done
done
echo "done"
