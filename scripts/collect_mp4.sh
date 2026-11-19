#!/bin/bash

cd download

for i in *.*
do
	echo "$i"
	bash -x ../convert_mp4_html5.sh "$i"
done
